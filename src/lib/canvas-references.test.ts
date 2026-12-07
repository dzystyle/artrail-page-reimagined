import { describe, expect, it } from "vitest";
import { addCanvasReference, addCanvasReferences, canvasArtReferences } from "./canvas-references";
import type { CanvasNode } from "./canvas-nodes";
describe("canvas references", () => {
  const node = (id: string, type: CanvasNode["type"], data: CanvasNode["data"]): CanvasNode => ({ id, type, position: { x: 0, y: 0 }, data });
  it("imports every completed art image, including filtered-out images, without documents or unfinished images", () => {
    const nodes = [node("player", "image", { name: "player.png", kind: "角色", url: "player.png" }), { ...node("scene", "image", { name: "scene.png", kind: "场景", url: "scene.png" }), hidden: true }, node("design", "design", { name: "游戏设计文档", kind: "设计" }), node("doc", "document", { name: "说明", kind: "文档", content: "说明" }), node("pending", "image", { name: "生成中", kind: "图片", url: "partial.png", partial: true }), node("empty", "image", { name: "等待", kind: "图片" })];
    expect(canvasArtReferences(nodes).map(item => item.id)).toEqual(["player", "scene"]);
  });
  it("batch import retains existing references and is idempotent", () => {
    const existing = [{ id: "doc", name: "设计", kind: "文档", content: "规则" }, { id: "player", name: "旧角色", kind: "角色" }];
    const images = [{ id: "player", name: "角色", kind: "角色", url: "player.png" }, { id: "scene", name: "场景", kind: "场景", url: "scene.png" }];
    const result = addCanvasReferences(existing, images);
    expect(result).toEqual([existing[0], ...images]);
    expect(addCanvasReferences(result, images)).toEqual(result);
    expect(existing).toHaveLength(2);
  });
  it("retains the clicked element data", () => {
    const reference = { id: "hero", name: "主角", kind: "角色", url: "data:image/png;base64,YQ==" };
    expect(addCanvasReference([], reference)).toEqual([reference]);
  });
  it("deduplicates repeated clicks and updates the reference", () => {
    expect(addCanvasReference([{ id: "hero", name: "旧主角", kind: "角色" }], { id: "hero", name: "新主角", kind: "角色" })).toEqual([{ id: "hero", name: "新主角", kind: "角色" }]);
  });
  it("supports multiple independent elements", () => {
    expect(addCanvasReference([{ id: "hero", name: "主角", kind: "角色" }], { id: "doc", name: "玩法", kind: "文档", content: "跳跃" })).toHaveLength(2);
  });
});
