import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { get, set } from "idb-keyval";
import { Check, CircleDashed, ClipboardList, Copy, Crown, Eye, Lock, Play, Plus, Server, Square, Swords, Trash2, UserPlus, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  MAX_ROOMS_LIMIT, ROOM_NAME_MAX, addTestPlayer, closeRoom, createRoom, defaultMultiplayerState, endMatch, joinMethodLabel, loadMultiplayerState, makeRoomCode,
  multiplayerBrief, multiplayerModes, multiplayerStatus, multiplayerStatusLabel, readiness, reconnectOptions, regions, removePlayer, seatedCount, serverAdvice, startMatch, updateConfig,
  type JoinMethod, type MultiplayerConfig, type MultiplayerMode, type MultiplayerResult, type MultiplayerState, type TestRoom,
} from "@/lib/game-multiplayer";

type Apply = (result: MultiplayerResult, done?: string) => boolean;
const card = "rounded-xl border border-border bg-card p-4 sm:p-5";
const chip = (on: boolean) => `h-8 rounded-full border px-3 text-xs transition-colors ${on ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-accent"}`;
const copy = async (text: string, done: string) => {
  try { await navigator.clipboard.writeText(text); toast.success(done); } catch { toast.error("复制失败，请手动复制"); }
};

export function MultiplayerPanel({ gameId, title, hasCode }: { gameId: string; title: string; hasCode: boolean }) {
  const key = `artrail-multiplayer:${gameId}`;
  const [state, setState] = useState<MultiplayerState | null>(null);
  useEffect(() => {
    let live = true;
    Promise.resolve().then(() => get(key)).then(saved => { if (live) setState(loadMultiplayerState(saved)); }).catch(() => { if (live) setState(defaultMultiplayerState()); });
    return () => { live = false; };
  }, [key]);
  const apply = useCallback<Apply>((result, done) => {
    if ("error" in result) { toast.error(result.error); return false; }
    setState(result.state);
    Promise.resolve().then(() => set(key, result.state)).catch(() => toast.error("保存到本机失败，刷新后可能丢失"));
    if (done) toast.success(done);
    return true;
  }, [key]);

  if (!state) return <p className="p-6 text-sm text-muted-foreground">正在读取多人游戏配置…</p>;
  const { config } = state;
  const change = (patch: Partial<MultiplayerConfig>, done?: string) => apply(updateConfig(state, patch), done);
  const status = multiplayerStatus(state, hasCode);
  const rooms = config.mode !== "async";

  return <div className="@container min-h-0 flex-1 overflow-y-auto">
    <div className="mx-auto max-w-[1120px] space-y-4 p-4 sm:p-6">
      <header className={`${card} flex flex-col gap-3 @2xl:flex-row @2xl:items-center @2xl:justify-between`}>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><Swords className="size-4 shrink-0 text-primary" /><h2 className="text-base font-semibold">多人游戏</h2>
            <span role="status" aria-label="多人游戏状态" className={`rounded-full border px-2 py-0.5 text-[11px] ${status === "off" ? "border-border text-muted-foreground" : status === "draft" ? "border-build/30 bg-build/10 text-build" : "border-primary/30 bg-primary/10 text-primary"}`}>{multiplayerStatusLabel[status]}</span></div>
          <p className="mt-1.5 text-xs leading-5 text-muted-foreground">先定好怎么联机、房间怎么开，再用测试房间把规则走一遍，最后把需求交给游戏开发。配置只保存在这台设备；联机服务尚未接入，这里不会产生真实的联机连接。</p>
        </div>
        <div className="flex shrink-0 items-center gap-2"><Label htmlFor="multiplayer-enabled" className="text-sm">启用多人游戏</Label><Switch id="multiplayer-enabled" checked={config.enabled} onCheckedChange={enabled => change({ enabled }, enabled ? "已启用多人游戏" : "已停用多人游戏")} /></div>
      </header>

      {!config.enabled ? <section className={`${card} text-center`}>
        <p className="text-sm font-medium">《{title.replace(/^《|》$/g, "")}》目前是单人游戏</p>
        <ol className="mx-auto mt-4 grid max-w-[720px] gap-2 text-left text-xs text-muted-foreground @xl:grid-cols-4">{["选择联机方案", "设置房间规则", "确认服务器需求", "测试房间预演"].map((step, index) => <li key={step} className="flex items-center gap-2 rounded-lg bg-secondary/60 px-3 py-2"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-background text-[10px] text-foreground">{index + 1}</span>{step}</li>)}</ol>
        <Button className="mt-5" onClick={() => change({ enabled: true }, "已启用多人游戏")}><Swords />启用多人游戏</Button>
      </section> : <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-4">
          <Section step={1} title="联机方案" hint="决定玩家之间如何同步，也决定要不要服务器。">
            <div role="radiogroup" aria-label="联机方案" className="grid gap-2 @xl:grid-cols-2">{(Object.keys(multiplayerModes) as MultiplayerMode[]).map(mode => {
              const info = multiplayerModes[mode], on = config.mode === mode;
              return <button key={mode} type="button" role="radio" aria-checked={on} onClick={() => { if (!on) change({ mode }, `已切换为${info.label}`); }} className={`rounded-lg border p-3 text-left transition-colors ${on ? "border-primary bg-primary/5" : "border-border hover:bg-accent"}`}>
                <span className="flex items-center justify-between gap-2"><span className="text-sm font-medium">{info.label}</span><span className={`rounded-full px-2 py-0.5 text-[10px] ${info.server ? "bg-secondary text-muted-foreground" : "bg-primary/10 text-primary"}`}>{info.server ? "需要服务器" : "无需服务器"}</span></span>
                <span className="mt-1.5 block text-xs leading-5 text-muted-foreground">{info.desc}</span>
                <span className="mt-1.5 block text-[11px] text-muted-foreground/80">适合：{info.fit}{info.server ? ` · ${info.players[0]}–${info.players[1]} 人` : ""}</span>
              </button>;
            })}</div>
          </Section>

          {rooms ? <>
            <Section step={2} title="房间规则" hint="玩家怎么进房、什么时候能开始、意外情况怎么处理。">
              <div className="grid gap-x-6 gap-y-5 @xl:grid-cols-2">
                <Range id="mp-max" label="每个房间人数上限" value={config.maxPlayers} min={multiplayerModes[config.mode].players[0]} max={multiplayerModes[config.mode].players[1]} unit="人" onChange={maxPlayers => change({ maxPlayers })} />
                <Range id="mp-min" label="满多少人可以开始" value={config.minPlayers} min={Math.min(2, config.maxPlayers)} max={config.maxPlayers} unit="人" onChange={minPlayers => change({ minPlayers })} />
                <div className="@xl:col-span-2"><p className="mb-2 text-xs font-medium">加入方式</p><div className="flex flex-wrap gap-2">{(Object.keys(joinMethodLabel) as JoinMethod[]).map(method => { const on = config.joinMethods.includes(method); return <button key={method} type="button" aria-pressed={on} className={chip(on)} onClick={() => change({ joinMethods: on ? config.joinMethods.filter(item => item !== method) : [...config.joinMethods, method] })}>{joinMethodLabel[method]}</button>; })}</div></div>
                <Toggle id="mp-midjoin" label="允许中途加入" hint="对局开始后还能进人" checked={config.midJoin} onChange={midJoin => change({ midJoin })} />
                <Toggle id="mp-spectators" label="允许观战" hint="满员或已开局时以观战身份进入" checked={config.spectators} onChange={spectators => change({ spectators })} />
                <div><Label htmlFor="mp-reconnect" className="text-xs font-medium">断线重连</Label>
                  <Select value={String(config.reconnectSeconds)} onValueChange={value => change({ reconnectSeconds: Number(value) })}><SelectTrigger id="mp-reconnect" className="mt-2 h-9 text-xs"><SelectValue /></SelectTrigger><SelectContent>{reconnectOptions.map(option => <SelectItem key={option} value={String(option)} className="text-xs">{option ? `保留席位 ${option} 秒` : "不保留席位"}</SelectItem>)}</SelectContent></Select></div>
                <div><p className="mb-2 text-xs font-medium">房主离开时</p><div className="flex gap-2">{([["transfer", "转交给下一位"], ["close", "解散房间"]] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={config.hostLeave === value} className={chip(config.hostLeave === value)} onClick={() => change({ hostLeave: value })}>{label}</button>)}</div></div>
              </div>
            </Section>

            <Section step={3} title="服务器需求" hint="房间型联机需要一台一直在线的云电脑来运行游戏服务器。">
              <ServerNeeds config={config} change={change} />
            </Section>

            <Section step={4} title="测试房间预演" hint="用测试玩家把上面的规则走一遍：满员、开局、中途加入、房主离开。不会产生真实联机。">
              <Rooms state={state} apply={apply} gameId={gameId} />
            </Section>
          </> : <Section step={2} title="异步挑战怎么玩" hint="不需要房间和常驻服务器，上线成本最低。">
            <ul className="space-y-2 text-xs leading-5 text-muted-foreground">
              <li>· 每位玩家独立游玩，结束后上报成绩，在排行榜上比拼。</li>
              <li>· 可以向好友发起挑战：对方看到你的成绩，再来一局超过你。</li>
              <li>· 需要游戏开发接入成绩上报与排行榜；当前游戏还没有这些能力。</li>
            </ul>
          </Section>}
        </div>

        <aside aria-label="上线准备" className={`${card} @4xl:sticky @4xl:top-4`}>
          <h3 className="text-sm font-semibold">上线准备</h3>
          <ul className="mt-3 space-y-3">{readiness(state, hasCode).map(item => <li key={item.id} className="flex gap-2.5 text-xs">
            <span className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full ${item.state === "done" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{item.state === "done" ? <Check className="size-3" /> : item.state === "blocked" ? <Lock className="size-3.5" /> : <CircleDashed className="size-4" />}</span>
            <span className="min-w-0"><span className="block font-medium">{item.label}<span className="sr-only">：{item.state === "done" ? "已完成" : item.state === "blocked" ? "待接入" : "待完成"}</span></span><span className="block text-muted-foreground">{item.hint}</span></span>
          </li>)}</ul>
          <Button variant="outline" size="sm" className="mt-4 w-full" onClick={() => void copy(multiplayerBrief(title, config), "联机开发需求已复制，可粘贴给游戏开发")}><ClipboardList />复制联机开发需求</Button>
          <p className="mt-3 text-[11px] leading-5 text-muted-foreground">带锁的两项需要接入云电脑和联机开发后才能完成，目前无法在这里解决。</p>
        </aside>
      </div>}
    </div>
  </div>;
}

function Section({ step, title, hint, children }: { step: number; title: string; hint: string; children: React.ReactNode }) {
  return <section aria-label={title} className={card}>
    <div className="mb-4 flex items-start gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-secondary text-xs font-medium">{step}</span><div className="min-w-0"><h3 className="text-sm font-semibold">{title}</h3><p className="mt-0.5 text-xs leading-5 text-muted-foreground">{hint}</p></div></div>
    {children}
  </section>;
}

function Range({ id, label, value, min, max, unit, onChange }: { id: string; label: string; value: number; min: number; max: number; unit: string; onChange: (value: number) => void }) {
  return <div><div className="mb-3 flex items-center justify-between text-xs"><Label htmlFor={id} className="text-xs font-medium">{label}</Label><span className="tabular-nums text-foreground">{value} {unit}</span></div>
    <Slider id={id} aria-label={label} min={min} max={max} step={1} value={[value]} disabled={min === max} onValueChange={([next]) => { if (next !== undefined && next !== value) onChange(next); }} /></div>;
}

function Toggle({ id, label, hint, checked, onChange }: { id: string; label: string; hint: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><div className="min-w-0"><Label htmlFor={id} className="text-xs font-medium">{label}</Label><p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p></div><Switch id={id} checked={checked} onCheckedChange={onChange} /></div>;
}

function ServerNeeds({ config, change }: { config: MultiplayerConfig; change: (patch: Partial<MultiplayerConfig>) => boolean }) {
  const advice = serverAdvice(config);
  return <div className="space-y-5">
    <div className="grid gap-x-6 gap-y-5 @xl:grid-cols-2">
      <div><Label htmlFor="mp-region" className="text-xs font-medium">服务器地区</Label>
        <Select value={config.region} onValueChange={region => change({ region })}><SelectTrigger id="mp-region" className="mt-2 h-9 text-xs"><SelectValue /></SelectTrigger><SelectContent>{regions.map(region => <SelectItem key={region} value={region} className="text-xs">{region}</SelectItem>)}</SelectContent></Select></div>
      <Range id="mp-rooms" label="同时开放的房间数" value={config.maxRooms} min={1} max={MAX_ROOMS_LIMIT} unit="个" onChange={maxRooms => change({ maxRooms })} />
    </div>
    <dl className="grid grid-cols-2 gap-2 text-xs">
      <div className="rounded-lg bg-secondary/60 p-3"><dt className="text-muted-foreground">同时在线上限</dt><dd className="mt-1 text-base font-semibold tabular-nums">{advice.peak} 人</dd><dd className="text-[11px] text-muted-foreground">{config.maxPlayers} 人 × {config.maxRooms} 个房间</dd></div>
      <div className="rounded-lg bg-secondary/60 p-3"><dt className="text-muted-foreground">参考套餐</dt><dd className="mt-1 text-base font-semibold">{advice.tier}</dd><dd className="text-[11px] text-muted-foreground">粗略建议，未做压测</dd></div>
    </dl>
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-dashed border-border p-3">
      <p className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground"><Server className="size-4 shrink-0" /><span>尚未连接云电脑，游戏服务器无法部署。</span></p>
      <Button asChild variant="outline" size="sm"><Link to="/settings">去创建云电脑</Link></Button>
    </div>
  </div>;
}

function Rooms({ state, apply, gameId }: { state: MultiplayerState; apply: Apply; gameId: string }) {
  const [name, setName] = useState("");
  const create = () => {
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    if (apply(createRoom(state, name, crypto.randomUUID(), makeRoomCode(bytes), new Date().toISOString()), "测试房间已创建")) setName("");
  };
  return <div className="space-y-3">
    <form className="flex gap-2" onSubmit={event => { event.preventDefault(); create(); }}>
      <Input aria-label="测试房间名称" value={name} maxLength={ROOM_NAME_MAX} placeholder="房间名称，例如：周五内测" className="h-9 text-xs" onChange={event => setName(event.target.value)} />
      <Button type="submit" size="sm" className="h-9 shrink-0"><Plus />创建测试房间</Button>
    </form>
    {state.rooms.length === 0 ? <p className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">还没有测试房间。创建一个，加入测试玩家并开一局，就能确认规则是否符合预期。</p>
      : <ul className="space-y-3">{state.rooms.map(room => <RoomCard key={room.id} room={room} state={state} apply={apply} gameId={gameId} />)}</ul>}
  </div>;
}

function RoomCard({ room, state, apply, gameId }: { room: TestRoom; state: MultiplayerState; apply: Apply; gameId: string }) {
  const { config } = state, seated = seatedCount(room), playing = room.status === "playing";
  const link = `${window.location.origin}/game?id=${gameId}&tab=game`;
  return <li aria-label={`测试房间 ${room.name}`} className="rounded-lg border border-border p-3">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <span className="min-w-0 truncate text-sm font-medium">{room.name}</span>
      <span className={`rounded-full px-2 py-0.5 text-[10px] ${playing ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground"}`}>{playing ? "对局中" : "等待中"}</span>
      <span className="flex items-center gap-1 text-xs tabular-nums text-muted-foreground"><Users className="size-3.5" />{seated}/{config.maxPlayers}</span>
      {config.joinMethods.includes("code") && <span className="font-mono text-xs tracking-widest text-muted-foreground">房间码 {room.code}</span>}
    </div>
    <ul aria-label={`${room.name} 的玩家`} className="mt-3 flex flex-wrap gap-1.5">{room.players.map(player => <li key={player.id} className="flex h-7 items-center gap-1 rounded-full bg-secondary pl-2.5 pr-1 text-xs">
      {player.id === room.hostId ? <Crown className="size-3 text-build" aria-label="房主" /> : player.spectator ? <Eye className="size-3 text-muted-foreground" aria-label="观战" /> : null}{player.name}
      <button type="button" aria-label={`移出 ${player.name}`} className="grid size-5 place-items-center rounded-full text-muted-foreground hover:bg-background hover:text-foreground" onClick={() => apply(removePlayer(state, room.id, player.id), player.id === room.hostId ? (state.rooms.length && config.hostLeave === "transfer" && room.players.some(other => other.id !== player.id && !other.spectator) ? "房主已离开，房间已转交" : "房主已离开，房间已解散") : `${player.name} 已离开`)}><X className="size-3" /></button>
    </li>)}</ul>
    <div className="mt-3 flex flex-wrap gap-1.5">
      <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => apply(addTestPlayer(state, room.id), "测试玩家已加入")}><UserPlus />加入测试玩家</Button>
      {playing ? <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => apply(endMatch(state, room.id), "对局已结束")}><Square />结束对局</Button>
        : <Button size="sm" className="h-8 text-xs" onClick={() => apply(startMatch(state, room.id), "对局已开始")}><Play />开始对局</Button>}
      {config.joinMethods.includes("link") && <Button variant="ghost" size="sm" className="h-8 text-xs" title="联机接入前，链接打开的是单人试玩" onClick={() => void copy(link, "已复制游戏链接；联机接入前打开的是单人试玩")}><Copy />复制邀请链接</Button>}
      <Button variant="ghost" size="sm" className="h-8 text-xs text-muted-foreground" onClick={() => apply(closeRoom(state, room.id), "测试房间已关闭")}><Trash2 />关闭房间</Button>
    </div>
  </li>;
}
