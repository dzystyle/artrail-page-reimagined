import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, ChevronRight, Crown, Plus, Send, ShieldCheck, Store, Trash2, Undo2, UserRound, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { usePublishStore, type ApplyPublish } from "@/hooks/use-publish-store";
import {
  ME, MEMBER_NAME_MAX, NOTE_MAX, TEAM_NAME_MAX, addMember, applyListing, createTeam, isLeader, publishActors, publishRelease,
  releaseStatusLabel, removeMember, reviewRelease, setMemberRole, submitForReview, visibleReleases, withdrawRelease,
  type PublishStore, type Release, type ReleaseScope, type ReleaseStatus, type Team,
} from "@/lib/game-publish";

type Apply = ApplyPublish;
const statusTone: Record<ReleaseStatus, string> = {
  shared: "border-border bg-secondary text-secondary-foreground",
  reviewing: "border-build/30 bg-build/10 text-build",
  approved: "border-primary/30 bg-primary/10 text-primary",
  rejected: "border-destructive/30 bg-destructive/10 text-destructive",
  withdrawn: "border-border bg-muted text-muted-foreground",
};
const time = (iso: string) => new Date(iso).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

export function GamePublishDialog({ gameId, title, hasCode }: { gameId: string; title: string; hasCode: boolean }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("publish");
  const { store, apply } = usePublishStore();
  const actors = useMemo(() => (store ? publishActors(store) : []), [store]);
  const releases = useMemo(() => (store ? visibleReleases(store) : []), [store]);
  const pending = store ? releases.filter(release => release.status === "reviewing" && isLeader(store.teams.find(team => team.id === release.teamId), store.actorId)).length : 0;

  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild><Button size="sm" className="gap-1.5 px-2.5 text-xs" aria-label="发布游戏"><Send className="size-3.5" /><span className="hidden sm:inline">发布</span></Button></DialogTrigger>
    <DialogContent className="flex h-[88dvh] w-[calc(100%-24px)] max-w-[880px] flex-col gap-0 overflow-hidden p-0">
      <DialogHeader className="shrink-0 border-b border-border px-5 py-4 pr-12 text-left">
        <DialogTitle className="flex min-w-0 items-center gap-2 text-base"><Send className="size-4 shrink-0 text-primary" /><span className="truncate">发布{title.startsWith("《") ? title : `《${title}》`}</span></DialogTitle>
        <DialogDescription className="text-xs">发给指定成员无需审核 · 发到团队需组长审核通过后团队可见，组长可再申请上架微信小程序</DialogDescription>
      </DialogHeader>
      {!store ? <p className="p-6 text-sm text-muted-foreground">正在读取团队…</p> : <>
        <div className="flex shrink-0 flex-col gap-2 border-b border-border bg-muted/30 px-5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="min-w-0 text-xs leading-5 text-muted-foreground">流程演示：尚未接入登录，团队和发布记录只保存在这台设备，其他人的设备看不到。</p>
          <div className="flex shrink-0 items-center gap-2"><Label htmlFor="publish-actor" className="shrink-0 text-xs text-muted-foreground">当前身份</Label>
            <Select value={store.actorId} onValueChange={actorId => apply({ store: { ...store, actorId } })}>
              <SelectTrigger id="publish-actor" className="h-8 w-[190px] text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>{actors.map(actor => <SelectItem key={actor.id} value={actor.id} className="text-xs">{actor.label}</SelectItem>)}</SelectContent>
            </Select></div>
        </div>
        <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col">
          <TabsList className="mx-5 mt-3 grid w-auto shrink-0 grid-cols-3 sm:w-fit">
            <TabsTrigger value="publish">发布</TabsTrigger>
            <TabsTrigger value="records">发布记录{pending > 0 && <span className="ml-1.5 rounded-full bg-build px-1.5 text-[10px] leading-4 text-background">{pending}</span>}</TabsTrigger>
            <TabsTrigger value="teams">团队管理</TabsTrigger>
          </TabsList>
          <TabsContent value="publish" className="mt-0 min-h-0 flex-1 overflow-y-auto px-5 py-4"><PublishForm store={store} apply={apply} gameId={gameId} title={title} hasCode={hasCode} onDone={() => setTab("records")} onTeams={() => setTab("teams")} /></TabsContent>
          <TabsContent value="records" className="mt-0 min-h-0 flex-1 overflow-y-auto px-5 py-4">
            {releases.length === 0 ? <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">当前身份还没有可查看的发布。</p>
              : <ul className="space-y-3">{releases.map(release => <ReleaseCard key={release.id} store={store} release={release} apply={apply} current={release.gameId === gameId} onNavigate={() => setOpen(false)} />)}</ul>}
          </TabsContent>
          <TabsContent value="teams" className="mt-0 min-h-0 flex-1 overflow-y-auto px-5 py-4"><TeamManager store={store} apply={apply} /></TabsContent>
        </Tabs>
      </>}
    </DialogContent>
  </Dialog>;
}

function PublishForm({ store, apply, gameId, title, hasCode, onDone, onTeams }: { store: PublishStore; apply: Apply; gameId: string; title: string; hasCode: boolean; onDone: () => void; onTeams: () => void }) {
  const teams = store.teams.filter(team => team.members.some(member => member.id === store.actorId));
  const [teamId, setTeamId] = useState("");
  const [scope, setScope] = useState<ReleaseScope>("team");
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const team = teams.find(item => item.id === teamId) ?? teams[0];
  const others = team?.members.filter(member => member.id !== store.actorId) ?? [];
  const chosen = picked.filter(id => others.some(member => member.id === id));
  const submit = () => {
    if (!team) return;
    if (apply(publishRelease(store, { gameId, title, hasCode, teamId: team.id, scope, memberIds: chosen, note }, crypto.randomUUID(), new Date().toISOString()), scope === "team" ? "已提交组长审核，通过后团队可见" : `已发布给 ${chosen.length} 位成员，无需审核`)) { setNote(""); setPicked([]); onDone(); }
  };
  return <form className="mx-auto max-w-[560px] space-y-5" onSubmit={event => { event.preventDefault(); submit(); }}>
    <ol aria-label="发布流程" className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
      {(scope === "team" ? ["发布到团队", "组长审核", "团队可见", "组长可申请上架小程序"] : ["发布给指定成员", "对方立即可见 · 无需审核"]).map((step, index) => <li key={step} className="flex items-center gap-1.5">{index > 0 && <ChevronRight className="size-3.5" />}<span className={`rounded-full border px-2.5 py-1 ${index === 0 ? "border-primary/30 bg-primary/10 text-primary" : "border-border"}`}>{index + 1}. {step}</span></li>)}
    </ol>
    {!hasCode && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">游戏还没有可试玩的版本，生成完成后才能发布。</p>}
    <div className="space-y-2"><Label htmlFor="publish-team">发布到</Label>
      <Select value={team?.id ?? ""} onValueChange={value => { setTeamId(value); setPicked([]); }}>
        <SelectTrigger id="publish-team"><SelectValue placeholder="选择团队" /></SelectTrigger>
        <SelectContent>{teams.map(item => <SelectItem key={item.id} value={item.id}>{item.name}（{item.members.length} 人）</SelectItem>)}</SelectContent>
      </Select></div>
    <div className="space-y-2"><Label>谁可以看</Label>
      <RadioGroup value={scope} onValueChange={value => setScope(value === "members" ? "members" : "team")} className="grid gap-2 sm:grid-cols-2">
        {([["team", Users, "整个团队", "组长审核通过后，团队所有成员都能查看和试玩"], ["members", UserRound, "指定成员", "无需审核，只有选中的人和你能马上看到"]] as const).map(([value, Icon, name, hint]) => <Label key={value} htmlFor={`scope-${value}`} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 font-normal ${scope === value ? "border-primary bg-primary/5" : "border-border"}`}>
          <RadioGroupItem id={`scope-${value}`} value={value} className="mt-0.5" /><span className="min-w-0"><span className="flex items-center gap-1.5 text-sm font-medium"><Icon className="size-4" />{name}</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">{hint}</span></span></Label>)}
      </RadioGroup></div>
    {scope === "members" && <fieldset className="space-y-2"><legend className="text-sm font-medium">选择成员{chosen.length > 0 && <span className="ml-2 text-xs font-normal text-muted-foreground">已选 {chosen.length} 人</span>}</legend>
      {others.length === 0 ? <p className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">这个团队还没有其他成员。<Button type="button" variant="link" size="sm" className="h-auto p-0 text-xs" onClick={onTeams}>去团队管理添加</Button></p>
        : <ul className="grid max-h-44 gap-1 overflow-y-auto rounded-lg border border-border p-2 sm:grid-cols-2">{others.map(member => <li key={member.id}><Label htmlFor={`pick-${member.id}`} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 font-normal hover:bg-accent">
          <Checkbox id={`pick-${member.id}`} checked={chosen.includes(member.id)} onCheckedChange={checked => setPicked(checked === true ? [...chosen, member.id] : chosen.filter(id => id !== member.id))} /><span className="min-w-0 flex-1 truncate text-sm">{member.name}</span>{member.role === "leader" && <span className="text-[10px] text-muted-foreground">组长</span>}</Label></li>)}</ul>}
    </fieldset>}
    <div className="space-y-2"><Label htmlFor="publish-note">发布说明<span className="ml-2 text-xs font-normal text-muted-foreground">选填 · {note.length}/{NOTE_MAX}</span></Label>
      <Textarea id="publish-note" value={note} maxLength={NOTE_MAX} onChange={event => setNote(event.target.value)} placeholder="这一版改了什么、希望大家重点体验什么" className="min-h-20 resize-none" /></div>
    <Button type="submit" className="w-full" disabled={!hasCode || !team}><Send />{scope === "team" ? "发布到团队并提交组长审核" : "发布给指定成员"}</Button>
  </form>;
}

function ReleaseCard({ store, release, apply, current, onNavigate }: { store: PublishStore; release: Release; apply: Apply; current: boolean; onNavigate: () => void }) {
  const team = store.teams.find(item => item.id === release.teamId);
  const name = (id: string) => (id === store.actorId ? "你" : team?.members.find(member => member.id === id)?.name ?? "已移除成员");
  const mine = release.authorId === store.actorId, leader = isLeader(team, store.actorId);
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const listing = release.listing;
  const [mini, setMini] = useState({ appId: listing?.appId ?? "", version: listing?.version ?? "", category: listing?.category ?? "" });
  const approved = release.status === "approved";
  const steps: [string, "done" | "now" | "todo"][] = [["组长审核", approved ? "done" : "now"], ["团队可见", approved ? "done" : "todo"], ["上架微信小程序", listing?.status === "approved" ? "done" : listing?.status === "pending" ? "now" : "todo"]];
  return <li aria-label={`${release.title} v${release.version}`} className="rounded-xl border border-border bg-card p-4">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
      <div className="min-w-0"><p className="truncate text-sm font-semibold">{release.title}<span className="ml-2 text-xs font-normal text-muted-foreground">v{release.version}</span></p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">{name(release.authorId)} 发布到「{team?.name}」 · {release.scope === "team" ? "整个团队可见" : `指定 ${release.memberIds.map(name).join("、") || "成员"} 可见`} · {time(release.createdAt)}</p></div>
      <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs ${statusTone[release.status]}`}>{releaseStatusLabel[release.status]}</span>
    </div>
    {release.note && <p className="mt-3 rounded-lg bg-muted/50 px-3 py-2 text-xs leading-5">{release.note}</p>}
    {release.status === "rejected" && release.reason && <p className="mt-3 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs leading-5"><span className="font-medium text-destructive">退回原因（{name(release.reviewerId ?? "")}）：</span>{release.reason}</p>}
    {release.scope === "team" && release.status !== "withdrawn" && <ol aria-label="发布进度" className="mt-3 grid grid-cols-3 gap-1.5 text-[11px]">{steps.map(([step, state]) => <li key={step} className={`flex items-center justify-center gap-1 rounded-md border px-1 py-1 ${state === "done" ? "border-primary/30 bg-primary/10 text-primary" : state === "now" ? "border-build/30 bg-build/10 text-build" : "border-border text-muted-foreground"}`}>{state === "done" && <Check className="size-3" />}{step}</li>)}</ol>}
    {release.scope === "members" && release.status === "shared" && <p className="mt-3 text-xs text-muted-foreground">发给指定成员无需审核，对方已经可以查看和试玩。</p>}
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {!current && <Button asChild size="sm" variant="outline"><Link to="/game" search={{ id: release.gameId, tab: "game", prompt: "", project: "ArTrail" }} onClick={onNavigate}>打开试玩</Link></Button>}
      {mine && release.status === "rejected" && <Button size="sm" onClick={() => apply(submitForReview(store, release.id), "已重新提交组长审核")}><ShieldCheck />修改后重新提交审核</Button>}
      {mine && release.status !== "approved" && release.status !== "withdrawn" && <Button size="sm" variant="ghost" onClick={() => apply(withdrawRelease(store, release.id), "已撤回，其他人不再可见")}><Undo2 />撤回</Button>}
      {leader && release.status === "reviewing" && !rejecting && <><Button size="sm" onClick={() => apply(reviewRelease(store, release.id, "approve"), "审核已通过")}><Check />通过</Button><Button size="sm" variant="outline" onClick={() => setRejecting(true)}><X />退回</Button></>}
            {mine && !leader && release.status === "reviewing" && <span className="text-xs text-muted-foreground">组长通过后团队才可见 · 切换到组长身份可体验审核</span>}
    </div>
    {leader && release.status === "reviewing" && rejecting && <form className="mt-3 space-y-2" onSubmit={event => { event.preventDefault(); if (apply(reviewRelease(store, release.id, "reject", reason), "已退回给发布者")) { setRejecting(false); setReason(""); } }}>
      <Label htmlFor={`reason-${release.id}`} className="text-xs">退回原因</Label>
      <Textarea id={`reason-${release.id}`} value={reason} maxLength={NOTE_MAX} onChange={event => setReason(event.target.value)} placeholder="告诉发布者需要修改什么" className="min-h-16 resize-none text-sm" />
      <div className="flex gap-2"><Button type="submit" size="sm" variant="destructive">确认退回</Button><Button type="button" size="sm" variant="ghost" onClick={() => setRejecting(false)}>取消</Button></div>
    </form>}
    {approved && release.scope === "team" && <section aria-label="微信小程序上架" className="mt-3 space-y-3 rounded-lg border border-border bg-muted/30 p-3">
      <p className="flex items-center gap-1.5 text-xs font-medium"><Store className="size-3.5" />上架微信小程序</p>
      {listing?.status === "pending" && <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span>{name(listing.applicantId)} 已申请上架（{listing.appId} · {listing.version} · {listing.category}），等待上架审核。</span><Button asChild size="sm" variant="outline"><Link to="/mini-games" onClick={onNavigate}>查看小游戏上架</Link></Button></div>}
      {listing?.status === "approved" && <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span>上架审核已通过。微信小程序服务尚未接入，游戏不会真的出现在微信里。</span><Button asChild size="sm" variant="outline"><Link to="/mini-games" onClick={onNavigate}>查看小游戏上架</Link></Button></div>}
      {listing?.status === "rejected" && <p className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs leading-5"><span className="font-medium text-destructive">上架申请被拒绝：</span>{listing.reason}</p>}
      {(!listing || listing.status === "rejected") && (leader ? <form className="space-y-3" onSubmit={event => { event.preventDefault(); apply(applyListing(store, release.id, mini, new Date().toISOString()), "已申请上架，可在左侧「小游戏上架」查看审核"); }}>
        <p className="text-xs leading-5 text-muted-foreground">填写小程序信息后提交上架申请，申请会出现在左侧菜单「小游戏上架」里等待审核。</p>
        <div className="grid gap-2 sm:grid-cols-3">
          <div className="space-y-1"><Label htmlFor={`appid-${release.id}`} className="text-xs">AppID</Label><Input id={`appid-${release.id}`} value={mini.appId} onChange={event => setMini({ ...mini, appId: event.target.value })} placeholder="wx 开头 18 位" className="h-8 text-xs" /></div>
          <div className="space-y-1"><Label htmlFor={`ver-${release.id}`} className="text-xs">版本号</Label><Input id={`ver-${release.id}`} value={mini.version} onChange={event => setMini({ ...mini, version: event.target.value })} placeholder="1.0.0" className="h-8 text-xs" /></div>
          <div className="space-y-1"><Label htmlFor={`cat-${release.id}`} className="text-xs">服务类目</Label><Input id={`cat-${release.id}`} value={mini.category} onChange={event => setMini({ ...mini, category: event.target.value })} placeholder="如：休闲游戏" className="h-8 text-xs" /></div>
        </div>
        <Button type="submit" size="sm"><Store />{listing ? "重新申请上架" : "申请上架微信小程序"}</Button>
      </form> : <p className="text-xs text-muted-foreground">团队已可见。只有组长可以申请把这款游戏上架微信小程序。</p>)}
    </section>}
  </li>;
}

function TeamManager({ store, apply }: { store: PublishStore; apply: Apply }) {
  const [teamName, setTeamName] = useState("");
  return <div className="space-y-4">
    <form className="flex gap-2" onSubmit={event => { event.preventDefault(); if (apply(createTeam(store, teamName, crypto.randomUUID()), "团队已创建")) setTeamName(""); }}>
      <Input aria-label="新团队名称" value={teamName} maxLength={TEAM_NAME_MAX} onChange={event => setTeamName(event.target.value)} placeholder="新团队名称" className="h-9" disabled={store.actorId !== ME} />
      <Button type="submit" variant="outline" className="shrink-0" disabled={store.actorId !== ME}><Plus />创建团队</Button>
    </form>
    {store.actorId !== ME && <p className="text-xs text-muted-foreground">切换回“我”后才能创建团队。</p>}
    {store.teams.map(team => <TeamCard key={team.id} store={store} team={team} apply={apply} />)}
  </div>;
}

function TeamCard({ store, team, apply }: { store: PublishStore; team: Team; apply: Apply }) {
  const [name, setName] = useState("");
  const manage = isLeader(team, store.actorId);
  return <section aria-label={team.name} className="rounded-xl border border-border bg-card p-4">
    <header className="flex items-center justify-between gap-3"><h3 className="min-w-0 truncate text-sm font-semibold"><Users className="mr-1.5 inline size-4 text-muted-foreground" />{team.name}</h3><span className="shrink-0 text-xs text-muted-foreground">{team.members.length} 人{!manage && " · 仅组长可管理"}</span></header>
    <ul className="mt-3 divide-y divide-border">{team.members.map(member => <li key={member.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2">
      <span className="flex min-w-0 items-center gap-2 text-sm">{member.role === "leader" ? <Crown className="size-4 shrink-0 text-build" /> : <UserRound className="size-4 shrink-0 text-muted-foreground" />}<span className="truncate">{member.name}</span>{member.id === store.actorId && <span className="shrink-0 text-[10px] text-muted-foreground">当前身份</span>}</span>
      <span className="flex shrink-0 items-center gap-1">
        <Select value={member.role} disabled={!manage} onValueChange={role => apply(setMemberRole(store, team.id, member.id, role === "leader" ? "leader" : "member"))}>
          <SelectTrigger aria-label={`${member.name}的角色`} className="h-8 w-[84px] text-xs"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="leader" className="text-xs">组长</SelectItem><SelectItem value="member" className="text-xs">成员</SelectItem></SelectContent>
        </Select>
        <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`移除${member.name}`} disabled={!manage || member.id === store.actorId} onClick={() => apply(removeMember(store, team.id, member.id), `已移除${member.name}`)}><Trash2 className="size-4" /></Button>
      </span></li>)}</ul>
    {manage && <form className="mt-3 flex gap-2" onSubmit={event => { event.preventDefault(); if (apply(addMember(store, team.id, name, crypto.randomUUID()), "成员已添加")) setName(""); }}>
      <Input aria-label={`${team.name}的新成员名称`} value={name} maxLength={MEMBER_NAME_MAX} onChange={event => setName(event.target.value)} placeholder="成员名称" className="h-9" />
      <Button type="submit" variant="outline" className="shrink-0"><Plus />添加成员</Button>
    </form>}
  </section>;
}
