import { describe, expect, it } from "vitest";
import { createCanvasTag, defaultCanvasTags, loadCanvasTags, matchesCanvasTagFilter, toggleCanvasTag } from "@/lib/canvas-tags";

describe("画布资产自定义分类", () => {
  it("默认提供状态与类型分类", () => {
    expect(loadCanvasTags(undefined).map(tag => tag.name)).toEqual(["待完善", "待审核", "需修改", "已定稿", "人物", "场景", "道具"]);
  });
  it("新增自定义分类并拒绝重名或空名", () => {
    const result = createCanvasTag(defaultCanvasTags, " 敌人 ", "pink", "custom-1");
    expect(result).toMatchObject({ tag: { id: "custom-1", name: "敌人", color: "pink", custom: true } });
    expect(createCanvasTag(defaultCanvasTags, "人物", "pink", "x")).toEqual({ error: "标签已存在" });
    expect(createCanvasTag(defaultCanvasTags, "  ", "pink", "x")).toEqual({ error: "请输入标签名称" });
  });
  it("一个资产可以勾选多个分类，再次点击取消", () => {
    expect(toggleCanvasTag(["todo"], "character")).toEqual(["todo", "character"]);
    expect(toggleCanvasTag(["todo", "character"], "todo")).toEqual(["character"]);
  });
  it("图层按分类和未分类筛选，已删除的分类不再计入", () => {
    const tags = defaultCanvasTags;
    expect(matchesCanvasTagFilter(["character"], tags, "character")).toBe(true);
    expect(matchesCanvasTagFilter(["character"], tags, "scene")).toBe(false);
    expect(matchesCanvasTagFilter(["deleted"], tags, "untagged")).toBe(true);
    expect(matchesCanvasTagFilter(undefined, tags, "all")).toBe(true);
  });
  it("保存过的分类列表覆盖默认值，删除的分类刷新后不恢复", () => {
    expect(loadCanvasTags([{ id: "final", name: "已定稿", color: "green" }]).map(tag => tag.id)).toEqual(["final"]);
  });
});
