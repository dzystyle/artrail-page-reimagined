/** Publishing rules for /game. Teams and releases are a device-local walkthrough: no accounts are involved. */
export type TeamRole = "leader" | "member";
export type TeamMember = { id: string; name: string; role: TeamRole };
export type Team = { id: string; name: string; members: TeamMember[] };
export type ReleaseScope = "team" | "members";
export type ReleaseStatus = "shared" | "reviewing" | "approved" | "rejected" | "withdrawn";
export type ListingStatus = "pending" | "approved" | "rejected";
/** A leader's request to put an approved team release on the WeChat mini program shelf. */
export type Listing = { appId: string; version: string; category: string; status: ListingStatus; applicantId: string; appliedAt: string; reviewedAt?: string; reason?: string };
export type Release = {
  id: string; gameId: string; title: string; version: number; teamId: string; authorId: string;
  scope: ReleaseScope; memberIds: string[]; note: string; status: ReleaseStatus; createdAt: string;
  reviewerId?: string; reason?: string; listing?: Listing;
};
export type PublishStore = { teams: Team[]; releases: Release[]; actorId: string };
export type PublishResult = { store: PublishStore } | { error: string };

export const PUBLISH_STORE_KEY = "artrail-game-publish-v1";
export const ME = "me";
export const TEAM_NAME_MAX = 20;
export const MEMBER_NAME_MAX = 16;
export const TEAM_LIMIT = 10;
export const MEMBER_LIMIT = 50;
export const NOTE_MAX = 200;

export const listingStatusLabel: Record<ListingStatus, string> = { pending: "待上架审核", approved: "上架审核通过", rejected: "上架被拒绝" };
export const releaseStatusLabel: Record<ReleaseStatus, string> = { shared: "指定成员可见", reviewing: "待组长审核", approved: "团队内可见", rejected: "已退回", withdrawn: "已撤回" };

export const initialPublishStore = (): PublishStore => ({
  teams: [{ id: "team-default", name: "我的团队", members: [{ id: ME, name: "我", role: "leader" }] }],
  releases: [], actorId: ME,
});

/** Anything that is not a saved store falls back to the starting team, so a damaged record never blocks publishing. */
export function loadPublishStore(saved: unknown): PublishStore {
  if (typeof saved !== "object" || saved === null) return initialPublishStore();
  const { teams, releases, actorId } = saved as Partial<PublishStore>;
  if (!Array.isArray(teams) || !Array.isArray(releases) || teams.length === 0) return initialPublishStore();
  const known = teams.some(team => team.members.some(member => member.id === actorId));
  return { teams, releases: releases.map(upgradeRelease), actorId: known && typeof actorId === "string" ? actorId : ME };
}

/** Records saved under the earlier rules: a team release always waits for the leader, a release to specific people is never reviewed. */
function upgradeRelease(saved: Release): Release {
  const { miniProgram: _draft, ...release } = saved as Release & { miniProgram?: unknown };
  if (release.scope === "team") return release.status === "shared" ? { ...release, status: "reviewing" } : release;
  if (release.status === "withdrawn" || release.status === "shared") return release;
  const { reason: _reason, reviewerId: _reviewer, listing: _listing, ...rest } = release;
  return { ...rest, status: "shared" };
}

const findTeam = (store: PublishStore, teamId: string) => store.teams.find(team => team.id === teamId);
const memberOf = (team: Team | undefined, id: string) => team?.members.find(member => member.id === id);
export const isLeader = (team: Team | undefined, id: string) => memberOf(team, id)?.role === "leader";
const withTeam = (store: PublishStore, team: Team): PublishStore => ({ ...store, teams: store.teams.map(item => (item.id === team.id ? team : item)) });
const withRelease = (store: PublishStore, release: Release): PublishStore => ({ ...store, releases: store.releases.map(item => (item.id === release.id ? release : item)) });

/** Everyone who can be picked as the acting identity, once each. */
export function publishActors(store: PublishStore): { id: string; name: string; label: string }[] {
  const seen = new Map<string, { id: string; name: string; label: string }>();
  for (const team of store.teams) for (const member of team.members) {
    if (seen.has(member.id)) continue;
    seen.set(member.id, { id: member.id, name: member.name, label: member.id === ME ? "我" : `${member.name}（${team.name} · ${member.role === "leader" ? "组长" : "成员"}）` });
  }
  return [...seen.values()];
}

export function createTeam(store: PublishStore, name: string, id: string): PublishResult {
  const trimmed = name.trim();
  if (store.actorId !== ME) return { error: "请切换回“我”再创建团队" };
  if (!trimmed) return { error: "请输入团队名称" };
  if (trimmed.length > TEAM_NAME_MAX) return { error: `团队名称最多 ${TEAM_NAME_MAX} 个字` };
  if (store.teams.some(team => team.name.toLowerCase() === trimmed.toLowerCase())) return { error: "已有同名团队" };
  if (store.teams.length >= TEAM_LIMIT) return { error: `最多创建 ${TEAM_LIMIT} 个团队` };
  return { store: { ...store, teams: [...store.teams, { id, name: trimmed, members: [{ id: ME, name: "我", role: "leader" }] }] } };
}

export function addMember(store: PublishStore, teamId: string, name: string, id: string): PublishResult {
  const team = findTeam(store, teamId);
  const trimmed = name.trim();
  if (!team) return { error: "团队不存在" };
  if (!isLeader(team, store.actorId)) return { error: "只有组长可以管理成员" };
  if (!trimmed) return { error: "请输入成员名称" };
  if (trimmed.length > MEMBER_NAME_MAX) return { error: `成员名称最多 ${MEMBER_NAME_MAX} 个字` };
  if (team.members.some(member => member.name.toLowerCase() === trimmed.toLowerCase())) return { error: "团队里已有同名成员" };
  if (team.members.length >= MEMBER_LIMIT) return { error: `每个团队最多 ${MEMBER_LIMIT} 人` };
  return { store: withTeam(store, { ...team, members: [...team.members, { id, name: trimmed, role: "member" }] }) };
}

export function setMemberRole(store: PublishStore, teamId: string, memberId: string, role: TeamRole): PublishResult {
  const team = findTeam(store, teamId);
  if (!team || !memberOf(team, memberId)) return { error: "成员不存在" };
  if (!isLeader(team, store.actorId)) return { error: "只有组长可以管理成员" };
  const members = team.members.map(member => (member.id === memberId ? { ...member, role } : member));
  if (!members.some(member => member.role === "leader")) return { error: "团队至少保留一位组长" };
  return { store: withTeam(store, { ...team, members }) };
}

/** Removing a member also removes them from that team's "specific people" lists. */
export function removeMember(store: PublishStore, teamId: string, memberId: string): PublishResult {
  const team = findTeam(store, teamId);
  if (!team || !memberOf(team, memberId)) return { error: "成员不存在" };
  if (!isLeader(team, store.actorId)) return { error: "只有组长可以管理成员" };
  if (memberId === store.actorId) return { error: "不能移除自己" };
  const members = team.members.filter(member => member.id !== memberId);
  if (!members.some(member => member.role === "leader")) return { error: "团队至少保留一位组长" };
  const releases = store.releases.map(release => (release.teamId === teamId ? { ...release, memberIds: release.memberIds.filter(item => item !== memberId) } : release));
  return { store: { ...withTeam(store, { ...team, members }), releases } };
}

export type PublishInput = { gameId: string; title: string; hasCode: boolean; teamId: string; scope: ReleaseScope; memberIds: string[]; note: string };

export function publishRelease(store: PublishStore, input: PublishInput, id: string, now: string): PublishResult {
  const team = findTeam(store, input.teamId);
  const note = input.note.trim();
  if (!input.hasCode) return { error: "游戏生成出可试玩版本后才能发布" };
  if (!team) return { error: "请选择团队" };
  if (!memberOf(team, store.actorId)) return { error: "你不在这个团队中" };
  if (note.length > NOTE_MAX) return { error: `发布说明最多 ${NOTE_MAX} 个字` };
  const memberIds = input.scope === "members" ? [...new Set(input.memberIds)].filter(item => item !== store.actorId && !!memberOf(team, item)) : [];
  if (input.scope === "members" && memberIds.length === 0) return { error: "请至少选择一位可查看的成员" };
  const version = store.releases.filter(release => release.gameId === input.gameId).length + 1;
  const release: Release = { id, gameId: input.gameId, title: input.title, version, teamId: team.id, authorId: store.actorId, scope: input.scope, memberIds, note, status: input.scope === "team" ? "reviewing" : "shared", createdAt: now };
  return { store: { ...store, releases: [release, ...store.releases] } };
}

/** Specific people: the author and the chosen members, no review. Whole team: the author and leaders at once, everyone else after the leader approves. */
export function canViewRelease(store: PublishStore, release: Release, actorId: string): boolean {
  const team = findTeam(store, release.teamId);
  if (!memberOf(team, actorId)) return false;
  if (release.authorId === actorId) return true;
  if (release.status === "withdrawn") return false;
  if (release.scope === "members") return release.memberIds.includes(actorId);
  return isLeader(team, actorId) || release.status === "approved";
}

export const visibleReleases = (store: PublishStore) => store.releases.filter(release => canViewRelease(store, release, store.actorId));

export function submitForReview(store: PublishStore, releaseId: string): PublishResult {
  const release = store.releases.find(item => item.id === releaseId);
  if (!release) return { error: "发布记录不存在" };
  if (release.authorId !== store.actorId) return { error: "只有发布者可以提交审核" };
  if (release.status !== "rejected") return { error: "当前状态不能提交审核" };
  const { reason: _reason, reviewerId: _reviewer, ...rest } = release;
  return { store: withRelease(store, { ...rest, status: "reviewing" }) };
}

export function withdrawRelease(store: PublishStore, releaseId: string): PublishResult {
  const release = store.releases.find(item => item.id === releaseId);
  if (!release) return { error: "发布记录不存在" };
  if (release.authorId !== store.actorId) return { error: "只有发布者可以撤回" };
  if (release.status === "approved" || release.status === "withdrawn") return { error: "当前状态不能撤回" };
  return { store: withRelease(store, { ...release, status: "withdrawn" }) };
}

export function reviewRelease(store: PublishStore, releaseId: string, decision: "approve" | "reject", reason = ""): PublishResult {
  const release = store.releases.find(item => item.id === releaseId);
  if (!release) return { error: "发布记录不存在" };
  if (!isLeader(findTeam(store, release.teamId), store.actorId)) return { error: "只有组长可以审核" };
  if (release.status !== "reviewing") return { error: "这条发布没有在等待审核" };
  const trimmed = reason.trim();
  if (decision === "reject" && !trimmed) return { error: "请填写退回原因" };
  if (trimmed.length > NOTE_MAX) return { error: `退回原因最多 ${NOTE_MAX} 个字` };
  const { reason: _reason, ...rest } = release;
  return { store: withRelease(store, decision === "approve" ? { ...rest, status: "approved", reviewerId: store.actorId } : { ...rest, status: "rejected", reviewerId: store.actorId, reason: trimmed }) };
}

export type MiniProgramInput = { appId: string; version: string; category: string };

export const memberName = (store: PublishStore, teamId: string, id: string) => memberOf(findTeam(store, teamId), id)?.name ?? "已移除成员";

/** Only a leader can ask for a team-visible game to go on the WeChat mini program shelf. Nothing is sent to WeChat. */
export function applyListing(store: PublishStore, releaseId: string, input: MiniProgramInput, now: string): PublishResult {
  const release = store.releases.find(item => item.id === releaseId);
  if (!release) return { error: "发布记录不存在" };
  if (release.scope !== "team" || release.status !== "approved") return { error: "组长审核通过、团队可见后才能申请上架" };
  if (!isLeader(findTeam(store, release.teamId), store.actorId)) return { error: "只有组长可以申请上架微信小程序" };
  if (release.listing?.status === "pending") return { error: "这款游戏已在等待上架审核" };
  if (release.listing?.status === "approved") return { error: "这款游戏已通过上架审核" };
  const appId = input.appId.trim(), version = input.version.trim(), category = input.category.trim();
  if (!/^wx[0-9a-f]{16}$/.test(appId)) return { error: "AppID 应为 wx 开头的 18 位字符" };
  if (!/^\d+\.\d+\.\d+$/.test(version)) return { error: "版本号格式应为 1.0.0" };
  if (!category) return { error: "请填写服务类目" };
  return { store: withRelease(store, { ...release, listing: { appId, version, category, status: "pending", applicantId: store.actorId, appliedAt: now } }) };
}

/** The shelf review desk has no team identity in this walkthrough: whoever opens it decides. A refusal needs a reason. */
export function reviewListing(store: PublishStore, releaseId: string, decision: "approve" | "reject", reason: string, now: string): PublishResult {
  const release = store.releases.find(item => item.id === releaseId);
  if (!release?.listing) return { error: "上架申请不存在" };
  if (release.listing.status !== "pending") return { error: "这条申请已经处理过" };
  const trimmed = reason.trim();
  if (decision === "reject" && !trimmed) return { error: "请填写拒绝原因" };
  if (trimmed.length > NOTE_MAX) return { error: `拒绝原因最多 ${NOTE_MAX} 个字` };
  const { reason: _reason, ...listing } = release.listing;
  return { store: withRelease(store, { ...release, listing: decision === "approve" ? { ...listing, status: "approved", reviewedAt: now } : { ...listing, status: "rejected", reviewedAt: now, reason: trimmed } }) };
}

/** Every listing request, waiting ones first, then newest first. */
export function listingRecords(store: PublishStore): (Release & { listing: Listing })[] {
  const rows = store.releases.filter((release): release is Release & { listing: Listing } => !!release.listing);
  return rows.sort((a, b) => Number(b.listing.status === "pending") - Number(a.listing.status === "pending") || b.listing.appliedAt.localeCompare(a.listing.appliedAt));
}
