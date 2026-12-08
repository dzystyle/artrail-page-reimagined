// Scene tree for the game preview: a small bridge script runs inside the sandboxed game frame,
// reports its real node hierarchy and applies preview-only transform edits sent by the workspace.

export type SceneNode = {
  id: string;
  name: string;
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  anchorX: number;
  anchorY: number;
  visible: boolean;
  opacity: number;
  width: number;
  height: number;
  edited: boolean;
  children: SceneNode[];
};

export type ScenePatch = Partial<Pick<SceneNode, "x" | "y" | "rotation" | "scaleX" | "scaleY" | "anchorX" | "anchorY" | "visible" | "opacity">>;
export type SceneRow = { node: SceneNode; depth: number; hasChildren: boolean; expanded: boolean };

export const SCENE_SOURCE = "artrail-scene";
export const SCENE_HOST = "artrail-scene-host";
export const MAX_SCENE_NODES = 400;
const MAX_DEPTH = 16;

const num = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Validates a tree message from the game frame; anything malformed is dropped. */
export function parseSceneTree(data: unknown): SceneNode[] | null {
  if (typeof data !== "object" || data === null) return null;
  const message = data as Record<string, unknown>;
  if (message["source"] !== SCENE_SOURCE || message["type"] !== "tree" || !Array.isArray(message["nodes"])) return null;
  let budget = MAX_SCENE_NODES;
  const read = (raw: unknown, depth: number): SceneNode | null => {
    if (typeof raw !== "object" || raw === null || budget <= 0 || depth > MAX_DEPTH) return null;
    const item = raw as Record<string, unknown>;
    const id = item["id"];
    if (typeof id !== "string" || !id || id.length > 40) return null;
    budget -= 1;
    const rawChildren = Array.isArray(item["children"]) ? item["children"] : [];
    const children: SceneNode[] = [];
    for (const child of rawChildren) { const node = read(child, depth + 1); if (node) children.push(node); }
    return {
      id,
      name: typeof item["name"] === "string" && item["name"] ? item["name"].slice(0, 80) : "node",
      x: num(item["x"], 0), y: num(item["y"], 0), rotation: num(item["rotation"], 0),
      scaleX: num(item["scaleX"], 1), scaleY: num(item["scaleY"], 1),
      anchorX: num(item["anchorX"], 0.5), anchorY: num(item["anchorY"], 0.5),
      visible: item["visible"] !== false, opacity: num(item["opacity"], 1),
      width: num(item["width"], 0), height: num(item["height"], 0),
      edited: item["edited"] === true, children,
    };
  };
  const nodes: SceneNode[] = [];
  for (const raw of message["nodes"]) { const node = read(raw, 0); if (node) nodes.push(node); }
  return nodes;
}

/** Keeps the value ranges the property panel promises. */
export function clampScenePatch(patch: ScenePatch): ScenePatch {
  const next: ScenePatch = {};
  if (patch.x !== undefined) next.x = clamp(num(patch.x, 0), -10000, 10000);
  if (patch.y !== undefined) next.y = clamp(num(patch.y, 0), -10000, 10000);
  if (patch.rotation !== undefined) next.rotation = clamp(num(patch.rotation, 0), -3600, 3600);
  if (patch.scaleX !== undefined) next.scaleX = clamp(num(patch.scaleX, 1), -20, 20);
  if (patch.scaleY !== undefined) next.scaleY = clamp(num(patch.scaleY, 1), -20, 20);
  if (patch.anchorX !== undefined) next.anchorX = clamp(num(patch.anchorX, 0.5), 0, 1);
  if (patch.anchorY !== undefined) next.anchorY = clamp(num(patch.anchorY, 0.5), 0, 1);
  if (patch.opacity !== undefined) next.opacity = clamp(num(patch.opacity, 1), 0, 1);
  if (patch.visible !== undefined) next.visible = patch.visible === true;
  return next;
}

export function countSceneNodes(nodes: SceneNode[]): number {
  return nodes.reduce((total, node) => total + 1 + countSceneNodes(node.children), 0);
}

export function findSceneNode(nodes: SceneNode[], id: string | null): SceneNode | undefined {
  if (!id) return undefined;
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findSceneNode(node.children, id);
    if (found) return found;
  }
  return undefined;
}

/** Matching nodes stay with their ancestors so the hierarchy remains readable. */
export function filterSceneTree(nodes: SceneNode[], query: string): SceneNode[] {
  const term = query.trim().toLowerCase();
  if (!term) return nodes;
  const walk = (list: SceneNode[]): SceneNode[] => list.flatMap(node => {
    const children = walk(node.children);
    return node.name.toLowerCase().includes(term) || children.length ? [{ ...node, children }] : [];
  });
  return walk(nodes);
}

/** Flattens the tree into visible rows; collapsed nodes hide their descendants unless everything is forced open. */
export function sceneRows(nodes: SceneNode[], collapsed: ReadonlySet<string>, expandAll = false): SceneRow[] {
  const rows: SceneRow[] = [];
  const walk = (list: SceneNode[], depth: number) => {
    for (const node of list) {
      const hasChildren = node.children.length > 0;
      const expanded = hasChildren && (expandAll || !collapsed.has(node.id));
      rows.push({ node, depth, hasChildren, expanded });
      if (expanded) walk(node.children, depth + 1);
    }
  };
  walk(nodes, 0);
  return rows;
}

// Runs inside the sandboxed game frame. Plain ES5, no template placeholders, never a closing script tag.
const bridge = `(function(){
var SRC="${SCENE_SOURCE}",HOST="${SCENE_HOST}",MAX=${MAX_SCENE_NODES};
var ids=new WeakMap(),byId={},state={},seq=0,count=0,selected=null,box=null,timer=0;
var SKIP=/^(SCRIPT|STYLE|LINK|META|TEMPLATE|NOSCRIPT|TITLE)$/;
function num(v,d){return typeof v==="number"&&isFinite(v)?v:d}
function idOf(el){var id=ids.get(el);if(!id){id="n"+(++seq);ids.set(el,id)}byId[id]=el;return id}
function label(el){var n=el.getAttribute("data-scene-name");if(n)return n;var t=el.tagName.toLowerCase();if(el.id)return t+"#"+el.id;var c=el.classList&&el.classList[0];return c?t+"."+c:t}
function node(el,depth){count++;var id=idOf(el),s=state[id],r=el.getBoundingClientRect(),cs=getComputedStyle(el),kids=[];
if(depth<14)for(var i=0;i<el.children.length&&count<MAX;i++){var c=el.children[i];if(c===box||SKIP.test(c.tagName))continue;kids.push(node(c,depth+1))}
var e=s||{};
return{id:id,name:label(el),x:num(e.x,0),y:num(e.y,0),rotation:num(e.rotation,0),scaleX:num(e.scaleX,1),scaleY:num(e.scaleY,1),anchorX:num(e.anchorX,.5),anchorY:num(e.anchorY,.5),visible:typeof e.visible==="boolean"?e.visible:cs.visibility!=="hidden"&&cs.display!=="none",opacity:num(e.opacity,num(parseFloat(cs.opacity),1)),width:Math.round(r.width),height:Math.round(r.height),edited:!!s,children:kids}}
function post(){if(!document.body)return;count=0;byId={};var tree=node(document.body,0);parent.postMessage({source:SRC,type:"tree",nodes:[tree]},"*")}
function later(){clearTimeout(timer);timer=setTimeout(post,150)}
function apply(el,s){var st=el.style;
st.translate=s&&(num(s.x,0)||num(s.y,0))?num(s.x,0)+"px "+num(s.y,0)+"px":"";
st.rotate=s&&num(s.rotation,0)?num(s.rotation,0)+"deg":"";
st.scale=s&&(num(s.scaleX,1)!==1||num(s.scaleY,1)!==1)?num(s.scaleX,1)+" "+num(s.scaleY,1):"";
st.transformOrigin=s&&(typeof s.anchorX==="number"||typeof s.anchorY==="number")?num(s.anchorX,.5)*100+"% "+num(s.anchorY,.5)*100+"%":"";
st.visibility=s&&typeof s.visible==="boolean"?(s.visible?"visible":"hidden"):"";
st.opacity=s&&typeof s.opacity==="number"?String(s.opacity):""}
function frame(){if(!selected||!byId[selected]||!box){if(box)box.style.display="none";return}
var r=byId[selected].getBoundingClientRect();box.style.display="block";box.style.left=r.left+"px";box.style.top=r.top+"px";box.style.width=r.width+"px";box.style.height=r.height+"px";requestAnimationFrame(frame)}
function select(id){selected=id&&byId[id]?id:null;
if(selected&&!box){box=document.createElement("div");box.setAttribute("aria-hidden","true");box.style.cssText="position:fixed;z-index:2147483647;pointer-events:none;box-sizing:border-box;border:2px dashed #38bdf8;box-shadow:0 0 0 1px rgba(0,0,0,.45);display:none";document.body.appendChild(box)}
frame()}
addEventListener("message",function(e){if(e.source!==parent)return;var d=e.data;if(!d||d.source!==HOST)return;
if(d.type==="request")post();
else if(d.type==="select")select(typeof d.id==="string"?d.id:null);
else if(d.type==="patch"&&typeof d.id==="string"&&byId[d.id]&&d.patch&&typeof d.patch==="object"){var s=state[d.id]||(state[d.id]={});for(var k in d.patch){var v=d.patch[k];if(k==="visible"){if(typeof v==="boolean")s.visible=v}else if(/^(x|y|rotation|scaleX|scaleY|anchorX|anchorY|opacity)$/.test(k)&&typeof v==="number"&&isFinite(v))s[k]=v}apply(byId[d.id],s);post()}
else if(d.type==="reset"&&typeof d.id==="string"&&byId[d.id]){delete state[d.id];apply(byId[d.id],null);post()}});
new MutationObserver(later).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["id","class","data-scene-name"]});
addEventListener("resize",later);addEventListener("load",post);post();
})();`;

/** Adds the bridge to generated game HTML without touching the game's own code. */
export function withSceneBridge(html: string): string {
  const tag = `<script data-artrail-scene>${bridge}</` + "script>";
  const at = html.toLowerCase().lastIndexOf("</body>");
  return at >= 0 ? html.slice(0, at) + tag + html.slice(at) : html + tag;
}
