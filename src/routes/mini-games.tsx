import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Check, Gamepad2, Store, X } from "lucide-react";
import { Sidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { usePublishStore, type ApplyPublish } from "@/hooks/use-publish-store";
import { NOTE_MAX, listingRecords, listingStatusLabel, memberName, reviewListing, type Listing, type ListingStatus, type PublishStore, type Release } from "@/lib/game-publish";

type Filter = ListingStatus | "all";
const filters: [Filter, string][] = [["pending", "待审核"], ["approved", "已通过"], ["rejected", "已拒绝"], ["all", "全部"]];
const isFilter = (value: unknown): value is Filter => filters.some(([id]) => id === value);

export const Route = createFileRoute("/mini-games")({
  validateSearch: (search: Record<string, unknown>): { status?: Filter } => (isFilter(search["status"]) ? { status: search["status"] } : {}),
  head: () => ({ meta: [
    { title: "小游戏上架 — ArTrail" },
    { name: "description", content: "查看团队申请上架微信小程序的游戏，核对上架资料并通过或拒绝申请。" },
    { property: "og:title", content: "小游戏上架 — ArTrail" },
    { property: "og:description", content: "集中处理团队游戏的微信小程序上架申请。" },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: MiniGamesPage,
});

const tone: Record<ListingStatus, string> = {
  pending: "border-build/30 bg-build/10 text-build",
  approved: "border-primary/30 bg-primary/10 text-primary",
  rejected: "border-destructive/30 bg-destructive/10 text-destructive",
};
const time = (iso: string) => new Date(iso).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

function MiniGamesPage() {
  const { store, apply } = usePublishStore();
  const { status } = Route.useSearch();
  const records = store ? listingRecords(store) : [];
  const count = (filter: Filter) => (filter === "all" ? records.length : records.filter(release => release.listing.status === filter).length);
  const active: Filter = status ?? (store && count("pending") === 0 && records.length > 0 ? "all" : "pending");
  const shown = active === "all" ? records : records.filter(release => release.listing.status === active);

  return <div className="flex h-screen bg-background text-foreground">
    <Sidebar />
    <main className="min-w-0 flex-1 overflow-y-auto">
      <header className="sticky top-0 z-10 flex h-[52px] items-center justify-between border-b border-border bg-background px-5 sm:px-8">
        <div className="flex min-w-0 items-center gap-2 text-sm"><Link to="/build" search={{ mode: "build" }} className="mr-2 lg:hidden" aria-label="返回构建游戏"><ArrowLeft className="size-4" /></Link><Store className="size-4 shrink-0 text-project-mint" /><span className="truncate">小游戏上架</span></div>
        <ThemeToggle />
      </header>
      <div className="mx-auto w-full max-w-[1040px] px-5 py-8 sm:px-8">
        <h1 className="text-2xl font-semibold tracking-tight">小游戏上架审核</h1>
        <p className="mt-2 max-w-[640px] text-sm leading-6 text-muted-foreground">组长为团队内已可见的游戏申请上架微信小程序后，申请会出现在这里。核对游戏和上架资料，再决定通过或拒绝。</p>
        <ol aria-label="上架流程" className="mt-5 grid gap-2 text-xs sm:grid-cols-4">{["发布到团队", "组长审核通过 · 团队可见", "组长申请上架", "上架审核（当前页面）"].map((step, index) => <li key={step} className={`rounded-lg border px-3 py-2 ${index === 3 ? "border-primary/30 bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}><span className="mr-1.5 font-medium">{index + 1}</span>{step}</li>)}</ol>
        <p className="mt-4 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-xs leading-5 text-muted-foreground">流程演示：尚未接入登录和微信小程序服务。这里由打开页面的人担任上架审核员，申请只保存在这台设备；审核通过也不会真的上架到微信。</p>

        <div role="tablist" aria-label="按审核状态筛选" className="mt-6 flex flex-wrap gap-2">{filters.map(([id, label]) => <Link key={id} to="/mini-games" search={{ status: id }} role="tab" aria-selected={active === id} className={`inline-flex h-9 items-center gap-2 rounded-full border px-4 text-sm ${active === id ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:text-foreground"}`}>{label}<span className="text-xs tabular-nums opacity-70">{count(id)}</span></Link>)}</div>

        {!store ? <p className="mt-6 text-sm text-muted-foreground">正在读取上架申请…</p>
          : shown.length === 0 ? <div className="mt-6 rounded-xl border border-dashed border-border px-6 py-14 text-center">
            <Store className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">{records.length === 0 ? "还没有上架申请" : `没有${filters.find(([id]) => id === active)?.[1] ?? ""}的申请`}</p>
            {records.length === 0 && <><p className="mx-auto mt-2 max-w-[420px] text-xs leading-5 text-muted-foreground">在游戏页点「发布」→ 发布到团队 → 组长审核通过后，组长在发布记录里点「申请上架微信小程序」，申请就会出现在这里。</p>
              <Button asChild size="sm" variant="outline" className="mt-4"><Link to="/build" search={{ mode: "build" }}>去构建游戏</Link></Button></>}
          </div>
          : <ul className="mt-6 space-y-4">{shown.map(release => <ListingCard key={release.id} store={store} release={release} apply={apply} />)}</ul>}
      </div>
    </main>
  </div>;
}

function ListingCard({ store, release, apply }: { store: PublishStore; release: Release & { listing: Listing }; apply: ApplyPublish }) {
  const { listing } = release;
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const team = store.teams.find(item => item.id === release.teamId);
  const who = (id: string | undefined) => (id ? memberName(store, release.teamId, id) : "—");
  const facts: [string, string][] = [
    ["所属团队", team?.name ?? "已删除团队"], ["游戏作者", who(release.authorId)], ["团队审核人", who(release.reviewerId)], ["申请人（组长）", who(listing.applicantId)],
    ["小程序 AppID", listing.appId], ["小程序版本", listing.version], ["服务类目", listing.category], ["申请时间", time(listing.appliedAt)],
  ];
  return <li aria-label={`${release.title} 上架申请`} className="rounded-xl border border-border bg-card p-4 sm:p-5">
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-muted"><Gamepad2 className="size-5 text-muted-foreground" /></span>
      <div className="min-w-0"><h2 className="truncate text-base font-semibold">{release.title}</h2><p className="mt-0.5 text-xs text-muted-foreground">团队发布 v{release.version} · 团队内可见</p></div>
      <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs ${tone[listing.status]}`}>{listingStatusLabel[listing.status]}</span>
    </div>
    <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4 sm:grid-cols-4">{facts.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-[11px] text-muted-foreground">{label}</dt><dd className="mt-0.5 truncate text-sm" title={value}>{value}</dd></div>)}</dl>
    {release.note && <p className="mt-4 rounded-lg bg-muted/50 px-3 py-2 text-xs leading-5"><span className="text-muted-foreground">发布说明：</span>{release.note}</p>}
    {listing.status === "rejected" && <p className="mt-4 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs leading-5"><span className="font-medium text-destructive">拒绝原因：</span>{listing.reason}<span className="ml-2 text-muted-foreground">{listing.reviewedAt && time(listing.reviewedAt)} · 组长可在发布记录里修改后重新申请</span></p>}
    {listing.status === "approved" && <p className="mt-4 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs leading-5">上架审核已通过{listing.reviewedAt && `（${time(listing.reviewedAt)}）`}。微信小程序服务尚未接入，游戏还没有真的上架到微信。</p>}
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <Button asChild size="sm" variant="outline"><Link to="/game" search={{ id: release.gameId, tab: "game", prompt: "", project: "ArTrail" }}><Gamepad2 />打开试玩</Link></Button>
      {listing.status === "pending" && !rejecting && <><Button size="sm" onClick={() => apply(reviewListing(store, release.id, "approve", "", new Date().toISOString()), `已通过《${release.title}》的上架申请`)}><Check />通过</Button><Button size="sm" variant="outline" onClick={() => setRejecting(true)}><X />拒绝</Button></>}
    </div>
    {listing.status === "pending" && rejecting && <form className="mt-3 space-y-2" onSubmit={event => { event.preventDefault(); if (apply(reviewListing(store, release.id, "reject", reason, new Date().toISOString()), "已拒绝，原因会显示给组长")) { setRejecting(false); setReason(""); } }}>
      <Label htmlFor={`refuse-${release.id}`} className="text-xs">拒绝原因<span className="ml-2 font-normal text-muted-foreground">{reason.length}/{NOTE_MAX}</span></Label>
      <Textarea id={`refuse-${release.id}`} value={reason} maxLength={NOTE_MAX} onChange={event => setReason(event.target.value)} placeholder="告诉组长需要补充或修改什么" className="min-h-16 resize-none text-sm" />
      <div className="flex gap-2"><Button type="submit" size="sm" variant="destructive">确认拒绝</Button><Button type="button" size="sm" variant="ghost" onClick={() => setRejecting(false)}>取消</Button></div>
    </form>}
  </li>;
}
