import { describe, expect, it } from "vitest";
import { clampScenePatch, countSceneNodes, filterSceneTree, parseSceneTree, SCENE_SOURCE, sceneRows, withSceneBridge, type SceneNode } from "@/lib/scene-tree";

const raw = (id: string, name: string, children: unknown[] = []) => ({ id, name, children });
const tree = (): SceneNode[] => parseSceneTree({ source: SCENE_SOURCE, type: "tree", nodes: [raw("n1", "body", [raw("n2", "div#hud", [raw("n3", "button.start")]), raw("n4", "canvas#game")])] }) ?? [];

describe("场景树", () => {
  it("只接受游戏画面发来的合法节点，并补齐默认变换", () => {
    expect(parseSceneTree({ source: "other", type: "tree", nodes: [] })).toBeNull();
    expect(parseSceneTree("tree")).toBeNull();
    const nodes = parseSceneTree({ source: SCENE_SOURCE, type: "tree", nodes: [raw("n1", "body", [{ name: "缺少标识" }, raw("n2", "canvas")])] });
    expect(countSceneNodes(nodes ?? [])).toBe(2);
    expect(nodes?.[0]).toMatchObject({ x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, anchorX: 0.5, visible: true, opacity: 1, edited: false });
  });
  it("搜索保留匹配节点及其上级", () => {
    const result = filterSceneTree(tree(), "START");
    expect(sceneRows(result, new Set()).map(row => row.node.name)).toEqual(["body", "div#hud", "button.start"]);
    expect(filterSceneTree(tree(), "不存在")).toEqual([]);
  });
  it("折叠节点后隐藏其下级，搜索时强制展开", () => {
    expect(sceneRows(tree(), new Set(["n2"])).map(row => row.node.id)).toEqual(["n1", "n2", "n4"]);
    expect(sceneRows(tree(), new Set(["n2"]), true).map(row => row.node.id)).toEqual(["n1", "n2", "n3", "n4"]);
  });
  it("属性调整限制在面板承诺的范围内", () => {
    expect(clampScenePatch({ anchorX: 3, anchorY: -1, opacity: 2, scaleX: 99, x: Number.NaN })).toEqual({ anchorX: 1, anchorY: 0, opacity: 1, scaleX: 20, x: 0 });
    expect(clampScenePatch({ visible: false })).toEqual({ visible: false });
  });
  it("向游戏页面注入读取脚本且不改动原有代码", () => {
    const html = "<html><body><canvas id=\"game\"></canvas><script>const end='</body>';</script></body></html>";
    const result = withSceneBridge(html);
    expect(result.replace(/<script data-artrail-scene>[\s\S]*?<\/script>/, "")).toBe(html);
    expect(result.endsWith("</script></body></html>")).toBe(true);
    expect(withSceneBridge("<canvas></canvas>").startsWith("<canvas></canvas><script data-artrail-scene>")).toBe(true);
  });
});
