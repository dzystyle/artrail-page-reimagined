import { describe, expect, it } from "vitest";
import { canReviewDevelopment, createDevelopmentBrief, mergeHandoffReferences } from "./game-agent-handoff";

const hero = { id: "hero", name: "主角", kind: "角色", url: "/hero.png" };
describe("双助手交接", () => {
  it("从美术交接到开发保留原有引用并按元素 id 去重", () => {
    const existing = { id: "scene", name: "场景", kind: "背景" };
    expect(mergeHandoffReferences([existing, hero], [hero])).toEqual([existing, hero]);
  });
  it("开发确认需要需求和至少一个美术引用", () => {
    expect(canReviewDevelopment("跳跃", [hero])).toBe(true);
    expect(canReviewDevelopment("跳跃", [])).toBe(false);
    expect(canReviewDevelopment("  ", [hero])).toBe(false);
  });
  it("确认交接保存资产用途快照而不更改原素材", () => {
    const brief = createDevelopmentBrief("  点击跳跃  ", [hero], { hero: "玩家角色" });
    expect(brief.text).toBe("点击跳跃");
    expect(brief.assets).toEqual([{ ...hero, use: "玩家角色" }]);
    expect(hero).not.toHaveProperty("use");
  });
});