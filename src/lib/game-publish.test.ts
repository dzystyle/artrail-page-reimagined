import { describe, expect, it } from "vitest";
import { ME, addMember, canViewRelease, createTeam, initialPublishStore, loadPublishStore, publishRelease, removeMember, reviewRelease, reviewListing, applyListing, listingRecords, setMemberRole, submitForReview, withdrawRelease, type PublishResult, type PublishStore } from "./game-publish";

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

  it("shares with specific people at once, without review and without the leader seeing it", () => {
    const store = ok(addMember(base(), team, "小吴", "wu"));
    const targeted = ok(publishRelease(as(store, "lin"), { ...input, scope: "members", memberIds: ["zhou"] }, "r2", now));
    const release = targeted.releases[0]!;
    expect(release.status).toBe("shared");
    expect(["lin", "zhou", "wu", ME, "outsider"].map(id => canViewRelease(targeted, release, id))).toEqual([true, true, false, false, false]);
    expect(err(submitForReview(targeted, "r2"))).toBe("当前状态不能提交审核");
    expect(err(reviewRelease(as(targeted, ME), "r2", "approve"))).toBe("这条发布没有在等待审核");
  });

  it("keeps a team release from the team until the leader approves it", () => {
    const reviewing = ok(publishRelease(as(base(), "lin"), input, "r1", now));
    const waiting = reviewing.releases[0]!;
    expect(waiting.status).toBe("reviewing");
    expect(["lin", "zhou", ME].map(id => canViewRelease(reviewing, waiting, id))).toEqual([true, false, true]);
    expect(err(reviewRelease(as(reviewing, "zhou"), "r1", "approve"))).toBe("只有组长可以审核");
    const approved = ok(reviewRelease(as(reviewing, ME), "r1", "approve"));
    expect(approved.releases[0]).toMatchObject({ status: "approved", reviewerId: ME });
    expect(canViewRelease(approved, approved.releases[0]!, "zhou")).toBe(true);
    expect(err(withdrawRelease(as(approved, "lin"), "r1"))).toBe("当前状态不能撤回");
  });

  it("needs a reason to send a team release back, and lets the author resubmit", () => {
    const reviewing = ok(publishRelease(as(base(), "lin"), input, "r1", now));
    expect(err(reviewRelease(as(reviewing, ME), "r1", "reject", "  "))).toBe("请填写退回原因");
    const rejected = ok(reviewRelease(as(reviewing, ME), "r1", "reject", "缺少结算页"));
    expect(rejected.releases[0]).toMatchObject({ status: "rejected", reason: "缺少结算页", reviewerId: ME });
    expect(canViewRelease(rejected, rejected.releases[0]!, "zhou")).toBe(false);
    expect(err(submitForReview(as(rejected, "zhou"), "r1"))).toBe("只有发布者可以提交审核");
    const again = ok(submitForReview(as(rejected, "lin"), "r1"));
    expect(again.releases[0]).toMatchObject({ status: "reviewing" });
    expect(again.releases[0]?.reason).toBeUndefined();
  });

  it("hides a withdrawn release from everyone but its author", () => {
    const store = ok(withdrawRelease(ok(publishRelease(as(base(), "lin"), input, "r1", now)), "r1"));
    const release = store.releases[0]!;
    expect([canViewRelease(store, release, "lin"), canViewRelease(store, release, "zhou"), canViewRelease(store, release, ME)]).toEqual([true, false, false]);
  });

  it("lets only a leader apply for the mini program shelf, and only once the team can see the game", () => {
    const details = { appId: "wx1234567890abcdef", version: "1.0.0", category: "休闲游戏" };
    const reviewing = ok(publishRelease(as(base(), "lin"), input, "r1", now));
    expect(err(applyListing(as(reviewing, ME), "r1", details, now))).toBe("组长审核通过、团队可见后才能申请上架");
    const targeted = ok(publishRelease(as(base(), ME), { ...input, scope: "members", memberIds: ["zhou"] }, "r2", now));
    expect(err(applyListing(targeted, "r2", details, now))).toBe("组长审核通过、团队可见后才能申请上架");
    const approved = ok(reviewRelease(as(reviewing, ME), "r1", "approve"));
    expect(err(applyListing(as(approved, "lin"), "r1", details, now))).toBe("只有组长可以申请上架微信小程序");
    expect(err(applyListing(approved, "r1", { ...details, appId: "abc" }, now))).toBe("AppID 应为 wx 开头的 18 位字符");
    expect(err(applyListing(approved, "r1", { ...details, version: "1.0" }, now))).toBe("版本号格式应为 1.0.0");
    expect(err(applyListing(approved, "r1", { ...details, category: " " }, now))).toBe("请填写服务类目");
    const applied = ok(applyListing(approved, "r1", details, now));
    expect(applied.releases[0]?.listing).toEqual({ ...details, status: "pending", applicantId: ME, appliedAt: now });
    expect(err(applyListing(applied, "r1", details, now))).toBe("这款游戏已在等待上架审核");
    expect(listingRecords(applied).map(release => release.id)).toEqual(["r1"]);
    expect(listingRecords(approved)).toEqual([]);
  });

  it("approves or refuses a listing request, needs a reason to refuse, and allows applying again after a refusal", () => {
    const details = { appId: "wx1234567890abcdef", version: "1.0.0", category: "休闲游戏" };
    const later = "2026-12-24T03:00:00.000Z";
    const applied = ok(applyListing(ok(reviewRelease(as(ok(publishRelease(as(base(), "lin"), input, "r1", now)), ME), "r1", "approve")), "r1", details, now));
    expect(err(reviewListing(applied, "r1", "reject", " ", later))).toBe("请填写拒绝原因");
    const refused = ok(reviewListing(applied, "r1", "reject", "缺少隐私说明", later));
    expect(refused.releases[0]?.listing).toMatchObject({ status: "rejected", reason: "缺少隐私说明", reviewedAt: later });
    expect(err(reviewListing(refused, "r1", "approve", "", later))).toBe("这条申请已经处理过");
    const again = ok(applyListing(refused, "r1", { ...details, version: "1.0.1" }, later));
    expect(again.releases[0]?.listing).toEqual({ ...details, version: "1.0.1", status: "pending", applicantId: ME, appliedAt: later });
    const passed = ok(reviewListing(again, "r1", "approve", "", later));
    expect(passed.releases[0]?.listing).toMatchObject({ status: "approved", reviewedAt: later });
    expect(passed.releases[0]?.listing?.reason).toBeUndefined();
    expect(err(applyListing(passed, "r1", details, later))).toBe("这款游戏已通过上架审核");
    expect(err(reviewListing(passed, "missing", "approve", "", later))).toBe("上架申请不存在");
  });

  it("brings records saved under the earlier rules in line with the current ones", () => {
    const old = { ...base(), releases: [
      { id: "a", gameId: "g", title: "t", version: 1, teamId: team, authorId: "lin", scope: "team", memberIds: [], note: "", status: "shared", createdAt: now },
      { id: "b", gameId: "g", title: "t", version: 2, teamId: team, authorId: "lin", scope: "members", memberIds: ["zhou"], note: "", status: "approved", reviewerId: ME, createdAt: now, miniProgram: { appId: "x" } },
    ] };
    const loaded = loadPublishStore(old);
    expect(loaded.releases.map(release => release.status)).toEqual(["reviewing", "shared"]);
    expect(loaded.releases[1]).not.toHaveProperty("miniProgram");
    expect(loaded.releases[1]).not.toHaveProperty("reviewerId");
  });

  it("falls back to the starting team for unusable saved data", () => {
    expect(loadPublishStore(null)).toEqual(initialPublishStore());
    expect(loadPublishStore({ teams: [], releases: [], actorId: ME })).toEqual(initialPublishStore());
    expect(loadPublishStore({ ...base(), actorId: "gone" }).actorId).toBe(ME);
  });
});
