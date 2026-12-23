import { describe, expect, it } from "vitest";
import { ME, addMember, canViewRelease, createTeam, initialPublishStore, loadPublishStore, publishRelease, removeMember, reviewRelease, saveMiniProgramDraft, setMemberRole, submitForReview, withdrawRelease, type PublishResult, type PublishStore } from "./game-publish";

const ok = (result: PublishResult): PublishStore => { if ("error" in result) throw new Error(result.error); return result.store; };
const err = (result: PublishResult) => ("error" in result ? result.error : "");
const as = (store: PublishStore, actorId: string): PublishStore => ({ ...store, actorId });
const team = "team-default";
/** 我 leads; 小林 and 小周 are members. */
const base = () => ok(addMember(ok(addMember(initialPublishStore(), team, "小林", "lin")), team, "小周", "zhou"));
const input = { gameId: "g1", title: "打地鼠", hasCode: true, teamId: team, scope: "team" as const, memberIds: [], note: "" };
const now = "2026-12-22T02:00:00.000Z";

describe("game publishing rules", () => {
  it("only a leader manages members, and a team keeps at least one leader", () => {
    const store = base();
    expect(err(addMember(as(store, "lin"), team, "新人", "new"))).toBe("只有组长可以管理成员");
    expect(err(addMember(store, team, " 小林 ", "dup"))).toBe("团队里已有同名成员");
    expect(err(setMemberRole(store, team, ME, "member"))).toBe("团队至少保留一位组长");
    expect(err(removeMember(store, team, ME))).toBe("不能移除自己");
    expect(ok(setMemberRole(store, team, "lin", "leader")).teams[0]?.members.find(member => member.id === "lin")?.role).toBe("leader");
  });

  it("creates a team led by me and rejects empty or duplicate names", () => {
    const store = ok(createTeam(base(), "美术组", "t2"));
    expect(store.teams[1]).toEqual({ id: "t2", name: "美术组", members: [{ id: ME, name: "我", role: "leader" }] });
    expect(err(createTeam(store, "美术组", "t3"))).toBe("已有同名团队");
    expect(err(createTeam(store, "  ", "t3"))).toBe("请输入团队名称");
  });

  it("needs a playable game and, for specific people, at least one other team member", () => {
    const store = as(base(), "lin");
    expect(err(publishRelease(store, { ...input, hasCode: false }, "r1", now))).toBe("游戏生成出可试玩版本后才能发布");
    expect(err(publishRelease(store, { ...input, scope: "members", memberIds: ["lin", "stranger"] }, "r1", now))).toBe("请至少选择一位可查看的成员");
    const release = ok(publishRelease(store, { ...input, scope: "members", memberIds: ["zhou", "zhou"] }, "r1", now)).releases[0];
    expect(release).toMatchObject({ version: 1, status: "shared", authorId: "lin", memberIds: ["zhou"] });
  });

  it("shows a team release to every member and a targeted one only to the chosen people, the author and leaders", () => {
    const store = ok(addMember(base(), team, "小吴", "wu"));
    const shared = ok(publishRelease(as(store, "lin"), input, "r1", now));
    const targeted = ok(publishRelease(as(store, "lin"), { ...input, scope: "members", memberIds: ["zhou"] }, "r2", now));
    const one = shared.releases[0]!, two = targeted.releases[0]!;
    expect(["lin", "zhou", "wu", ME].map(id => canViewRelease(shared, one, id))).toEqual([true, true, true, true]);
    expect(["lin", "zhou", "wu", ME].map(id => canViewRelease(targeted, two, id))).toEqual([true, true, false, true]);
    expect(canViewRelease(targeted, two, "outsider")).toBe(false);
  });

  it("hides a withdrawn release from everyone but its author", () => {
    const store = ok(withdrawRelease(ok(publishRelease(as(base(), "lin"), input, "r1", now)), "r1"));
    const release = store.releases[0]!;
    expect([canViewRelease(store, release, "lin"), canViewRelease(store, release, "zhou"), canViewRelease(store, release, ME)]).toEqual([true, false, false]);
  });

  it("sends a member's team release straight to leader review without another submission", () => {
    const published = ok(publishRelease(as(base(), "lin"), input, "r1", now));
    expect(published.releases[0]).toMatchObject({ status: "reviewing", authorId: "lin", scope: "team" });
    expect(err(submitForReview(published, "r1"))).toBe("当前状态不能提交审核");
    expect(ok(reviewRelease(as(published, ME), "r1", "approve")).releases[0]).toMatchObject({ status: "approved", reviewerId: ME });
  });

  it("lets only leaders decide and requires a reason before resubmitting a rejection", () => {
    const published = ok(publishRelease(as(base(), "lin"), input, "r1", now));
    expect(err(submitForReview(as(published, "zhou"), "r1"))).toBe("只有发布者可以提交审核");
    const reviewing = published;
    expect(err(reviewRelease(as(reviewing, "zhou"), "r1", "approve"))).toBe("只有组长可以审核");
    expect(err(reviewRelease(as(reviewing, ME), "r1", "reject", "  "))).toBe("请填写退回原因");
    const rejected = ok(reviewRelease(as(reviewing, ME), "r1", "reject", "缺少结算页"));
    expect(rejected.releases[0]).toMatchObject({ status: "rejected", reason: "缺少结算页", reviewerId: ME });
    const again = ok(submitForReview(as(rejected, "lin"), "r1"));
    expect(again.releases[0]?.reason).toBeUndefined();
    expect(ok(reviewRelease(as(again, ME), "r1", "approve")).releases[0]).toMatchObject({ status: "approved", reviewerId: ME });
  });

  it("opens the mini program step only after approval and validates the submission details", () => {
    const reviewing = ok(publishRelease(as(base(), "lin"), input, "r1", now));
    const details = { appId: "wx1234567890abcdef", version: "1.0.0", category: "休闲游戏" };
    expect(err(saveMiniProgramDraft(reviewing, "r1", details, now))).toBe("组长审核通过后才能准备小程序提交");
    const approved = as(ok(reviewRelease(as(reviewing, ME), "r1", "approve")), "lin");
    expect(err(saveMiniProgramDraft(approved, "r1", { ...details, appId: "abc" }, now))).toBe("AppID 应为 wx 开头的 18 位字符");
    expect(err(saveMiniProgramDraft(approved, "r1", { ...details, version: "1.0" }, now))).toBe("版本号格式应为 1.0.0");
    expect(err(saveMiniProgramDraft(as(approved, "zhou"), "r1", details, now))).toBe("只有发布者或组长可以填写提交资料");
    expect(ok(saveMiniProgramDraft(approved, "r1", details, now)).releases[0]?.miniProgram).toEqual({ ...details, savedAt: now });
    expect(err(withdrawRelease(approved, "r1"))).toBe("当前状态不能撤回");
  });

  it("falls back to the starting team for unusable saved data", () => {
    expect(loadPublishStore(null)).toEqual(initialPublishStore());
    expect(loadPublishStore({ teams: [], releases: [], actorId: ME })).toEqual(initialPublishStore());
    expect(loadPublishStore({ ...base(), actorId: "gone" }).actorId).toBe(ME);
  });
});
