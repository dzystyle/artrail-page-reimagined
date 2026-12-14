import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Layers2, ListTree, MousePointerClick, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { clampScenePatch, countSceneNodes, filterSceneTree, findSceneNode, MAX_SCENE_TEXT, parseScenePick, parseSceneTree, sceneAncestors, SCENE_HOST, sceneRows, withSceneBridge, type SceneNode, type ScenePatch } from "@/lib/scene-tree";

type NumberKey = Exclude<keyof ScenePatch, "visible" | "text">;

function NumberField({ label, value, step = 1, onCommit }: { label: string; value: number; step?: number; onCommit: (value: number) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const shown = String(Math.round(value * 1000) / 1000);
  const [draft, setDraft] = useState(shown);
  useEffect(() => { if (document.activeElement !== ref.current) setDraft(shown); }, [shown]);
  return <input ref={ref} type="number" inputMode="decimal" step={step} aria-label={label} value={draft} className="h-7 w-full min-w-0 rounded-md border border-input bg-background px-2 text-xs tabular-nums outline-hidden focus-visible:ring-2 focus-visible:ring-ring" onChange={event => { const text = event.target.value; setDraft(text); const next = Number(text); if (text.trim() !== "" && Number.isFinite(next)) onCommit(next); }} onBlur={() => setDraft(shown)} />;
}

function TextField({ value, onCommit }: { value: string; onCommit: (value: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState(value);
  useEffect(() => { if (document.activeElement !== ref.current) setDraft(value); }, [value]);
  return <textarea ref={ref} aria-label="文字内容" rows={3} maxLength={MAX_SCENE_TEXT} value={draft} placeholder="输入要显示的文字" className="w-full min-w-0 resize-y rounded-md border border-input bg-background px-2 py-1.5 text-xs leading-relaxed outline-hidden focus-visible:ring-2 focus-visible:ring-ring" onChange={event => { setDraft(event.target.value); onCommit(event.target.value); }} onBlur={() => setDraft(value)} />;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return <section><button type="button" aria-expanded={open} className="flex w-full items-center gap-1.5 rounded-md bg-muted px-2 py-1.5 text-xs font-medium" onClick={() => setOpen(value => !value)}>{open ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}{title}</button>{open && <div className="space-y-2 px-2 py-2.5">{children}</div>}</section>;
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => <div className="grid grid-cols-[84px_minmax(0,1fr)] items-center gap-2 text-xs"><span className="text-muted-foreground">{label}</span><div className="flex min-w-0 items-center gap-1.5">{children}</div></div>;
const Axis = ({ name }: { name: string }) => <span className="shrink-0 text-[11px] font-semibold text-link">{name}</span>;

/** Game preview with a scene tree read from the running game and preview-only property edits. */
export function GameScenePreview({ title, code }: { title: string; code: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const srcDoc = useMemo(() => withSceneBridge(code), [code]);
  const [open, setOpen] = useState(false);
  const [nodes, setNodes] = useState<SceneNode[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [query, setQuery] = useState("");
  const [picking, setPicking] = useState(true);
  const tree = useRef<HTMLDivElement>(null);

  const send = useCallback((message: Record<string, unknown>) => { frame.current?.contentWindow?.postMessage({ source: SCENE_HOST, ...message }, "*"); }, []);
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!frame.current || event.source !== frame.current.contentWindow) return;
      const next = parseSceneTree(event.data);
      if (next) { setNodes(next); return; }
      const picked = parseScenePick(event.data);
      if (picked) { setSelectedId(picked); setQuery(""); }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  useEffect(() => { setNodes(null); setSelectedId(null); }, [srcDoc]);

  const selected = nodes ? findSceneNode(nodes, selectedId) : undefined;
  useEffect(() => { if (selectedId && nodes && !selected) setSelectedId(null); }, [nodes, selected, selectedId]);
  // A node picked in the game may sit inside collapsed parents: open the path and bring its row into view.
  useEffect(() => {
    if (!selectedId || !nodes) return;
    const path = sceneAncestors(nodes, selectedId);
    setCollapsed(current => path.some(id => current.has(id)) ? new Set([...current].filter(id => !path.includes(id))) : current);
  }, [selectedId, nodes]);
  const rows = useMemo(() => sceneRows(filterSceneTree(nodes ?? [], query), collapsed, query.trim() !== ""), [nodes, query, collapsed]);
  const total = nodes ? countSceneNodes(nodes) : 0;

  const selectedShown = rows.some(row => row.node.id === selectedId);
  useEffect(() => { if (selectedShown) tree.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }); }, [selectedId, selectedShown]);

  const select = (id: string | null) => { setSelectedId(id); send({ type: "select", id }); };
  const toggle = () => { if (open) { select(null); send({ type: "pick", on: false }); setOpen(false); } else { setOpen(true); send({ type: "request" }); send({ type: "pick", on: picking }); } };
  const togglePicking = () => { send({ type: "pick", on: !picking }); setPicking(!picking); };
  const patch = (value: ScenePatch) => { if (selected) send({ type: "patch", id: selected.id, patch: clampScenePatch(value) }); };
  const field = (key: NumberKey, label: string, step?: number) => selected && <NumberField key={`${selected.id}-${key}`} label={label} value={selected[key]} {...(step ? { step } : {})} onCommit={value => patch({ [key]: value })} />;
  const flip = (id: string) => setCollapsed(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  return <div className="relative flex min-h-0 w-full flex-1 flex-col">
    <iframe ref={frame} title={`${title} 试玩`} sandbox="allow-scripts allow-pointer-lock" srcDoc={srcDoc} onLoad={() => { if (open) send({ type: "pick", on: picking }); }} className="min-h-0 w-full flex-1 border-0 bg-black" />
    <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center">
      <Button type="button" size="sm" variant={open ? "default" : "secondary"} aria-pressed={open} className="pointer-events-auto h-8 gap-1.5 rounded-full px-3.5 text-xs shadow-md" onClick={toggle}><ListTree className="size-3.5" />场景树</Button>
    </div>
    {open && <section aria-label="场景树" className="absolute left-3 top-14 z-10 flex max-h-[min(560px,calc(100%-4.25rem))] w-[min(320px,calc(100%-1.5rem))] flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl max-sm:max-h-[42%]">
      <header className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2 text-sm font-medium"><Layers2 className="size-4 text-link" /><span className="min-w-0 flex-1">场景树{nodes ? <span className="ml-1.5 text-xs font-normal text-muted-foreground">{total} 个节点</span> : null}</span><Button type="button" variant={picking ? "default" : "outline"} size="sm" aria-pressed={picking} title={picking ? "点击游戏画面选中节点；关闭后可继续试玩" : "开启后点击游戏画面选中节点"} className="h-7 gap-1 px-2 text-[11px]" onClick={togglePicking}><MousePointerClick className="size-3.5" />画面点选</Button><Button type="button" variant="ghost" size="icon" className="size-7" aria-label="关闭场景树" onClick={toggle}><X /></Button></header>
      <div className="shrink-0 border-b border-border p-2"><label className="flex h-8 items-center gap-2 rounded-md border border-input bg-background px-2 text-xs"><Search className="size-3.5 shrink-0 text-muted-foreground" /><input aria-label="搜索节点" placeholder="搜索节点" value={query} onChange={event => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent outline-hidden placeholder:text-muted-foreground" /></label></div>
      <div ref={tree} role="tree" aria-label="场景节点" className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {!nodes ? <p role="status" className="p-4 text-center text-xs text-muted-foreground">正在读取游戏场景…</p> : !rows.length ? <p className="p-4 text-center text-xs text-muted-foreground">没有匹配的节点</p> : rows.map(({ node, depth, hasChildren, expanded }) => {
          const active = node.id === selectedId;
          return <div key={node.id} role="treeitem" aria-level={depth + 1} aria-selected={active} {...(hasChildren ? { "aria-expanded": expanded } : {})} className="flex items-center" style={{ paddingLeft: depth * 14 }}>
            {hasChildren ? <button type="button" aria-label={`${expanded ? "折叠" : "展开"} ${node.name}`} disabled={query.trim() !== ""} className="grid size-6 shrink-0 place-items-center rounded text-muted-foreground hover:text-foreground" onClick={() => flip(node.id)}>{expanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}</button> : <span className="size-6 shrink-0" />}
            <button type="button" aria-label={`选择节点：${node.name}`} className={`flex h-7 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-left text-xs ${active ? "bg-primary text-primary-foreground" : "hover:bg-muted"} ${node.visible ? "" : "opacity-50"}`} onClick={() => select(active ? null : node.id)}><Layers2 className={`size-3.5 shrink-0 ${active ? "" : "text-link"}`} /><span className="min-w-0 flex-1 truncate">{node.name}</span>{node.edited && <span title="已在本次预览中调整" className="size-1.5 shrink-0 rounded-full bg-create" />}</button>
          </div>;
        })}
      </div>
      <p className="shrink-0 border-t border-border bg-muted/50 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">{picking ? "点击游戏画面即可选中节点，关闭「画面点选」后可继续试玩。" : "画面点选已关闭，可正常试玩。"}调整只作用于本次试玩，不会改动游戏代码。</p>
    </section>}
    {open && selected && <section aria-label="属性设置" className="absolute right-3 top-14 z-10 flex max-h-[calc(100%-4.25rem)] w-[min(320px,calc(100%-1.5rem))] flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl max-sm:bottom-3 max-sm:top-auto max-sm:max-h-[46%]">
      <header className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2 text-sm font-medium"><SlidersHorizontal className="size-4 text-link" /><span className="flex-1">属性设置</span><Button type="button" variant="ghost" size="icon" className="size-7" aria-label="关闭属性设置" onClick={() => select(null)}><X /></Button></header>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
        <div className="flex items-center gap-2 border-b border-border px-1 pb-2 text-xs"><span className="min-w-0 flex-1 truncate font-medium" title={selected.name}>{selected.name}</span><span className="shrink-0 tabular-nums text-muted-foreground">{selected.width} × {selected.height}</span></div>
        <Section title="文字">
          {selected.text !== null ? <TextField key={selected.id} value={selected.text} onCommit={text => patch({ text })} /> : <p className="text-[11px] leading-relaxed text-muted-foreground">此节点没有可修改的文字。画在游戏画面里的文字不是独立节点，无法在这里修改。</p>}
        </Section>
        <Section title="变换">
          <Row label="位置偏移"><Axis name="X" />{field("x", "位置偏移 X")}<Axis name="Y" />{field("y", "位置偏移 Y")}</Row>
          <Row label="旋转 (Z)"><Axis name="Z" />{field("rotation", "旋转 Z")}</Row>
          <Row label="缩放"><Axis name="X" />{field("scaleX", "缩放 X", 0.1)}<Axis name="Y" />{field("scaleY", "缩放 Y", 0.1)}</Row>
          <Row label="锚点 X (0–1)">{field("anchorX", "锚点 X", 0.1)}</Row>
          <Row label="锚点 Y (0–1)">{field("anchorY", "锚点 Y", 0.1)}</Row>
        </Section>
        <Section title="显示">
          <Row label="可见"><Switch aria-label="可见" checked={selected.visible} onCheckedChange={visible => patch({ visible })} /></Row>
          <Row label="不透明度">{field("opacity", "不透明度", 0.1)}</Row>
        </Section>
        <Button type="button" variant="outline" size="sm" className="h-8 w-full gap-1.5 text-xs" disabled={!selected.edited} onClick={() => send({ type: "reset", id: selected.id })}><RotateCcw className="size-3.5" />恢复此节点</Button>
      </div>
    </section>}
  </div>;
}
