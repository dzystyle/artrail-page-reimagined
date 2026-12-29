import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowUp, Code2, Download, FileText, Gamepad2, Image, Layers, Loader2, MessageSquare, PanelLeftClose, PanelLeftOpen, Play, RotateCcw, Sparkles, Swords, Settings, AlertCircle, Check } from "lucide-react";
import { GameChatComposer } from "@/components/game-chat-composer";
import { GameDevAgent } from "@/components/game-dev-agent";
import { GameChatMessage } from "@/components/game-chat-message";
import { GameAssetCanvas } from "@/components/game-asset-canvas";
import { GameDesignEditor } from "@/components/game-design-editor";
import { GameLevelTable } from "@/components/game-level-table";
import { levelsMarkdown } from "@/lib/game-levels";
import { withMoleLevels } from "@/lib/mole-levels";
import { get, set } from "idb-keyval";
import type { GameDesign } from "@/lib/game-pipeline";
import { GameSettings } from "@/components/game-settings";
import { MultiplayerPanel } from "@/components/multiplayer-panel";
import { Button } from "@/components/ui/button";
import { type WorkspaceTab } from "@/lib/game-workspace";
import { nextStep, statusLabel } from "@/lib/game-pipeline";
import { generateAsset, generateCode, generateDesign, getGame, listGames, restoreGameVersion, retryGame, reviseGame } from "@/lib/games.functions";
import { gameListKey, gameListOptions } from "@/lib/game-list";

import { addCanvasReference, addCanvasReferences, type CanvasReference } from "@/lib/canvas-references";
import { mergeHandoffReferences } from "@/lib/game-agent-handoff";
import { GameScenePreview } from "@/components/game-scene-preview";
import { GamePrdDialog } from "@/components/game-prd-dialog";
import { GamePublishDialog } from "@/components/game-publish-dialog";
import { toast } from "sonner";

const tabs = [{ id: "game", label: "Game", icon: Gamepad2 }, { id: "design", label: "Design", icon: FileText }, { id: "canvas", label: "Canvas", icon: Layers }, { id: "assets", label: "Assets", icon: Image }, { id: "code", label: "Code", icon: Code2 }, { id: "multiplayer", label: "多人游戏", icon: Swords }] as const;

const busy = (s?: string) => s === "designing" || s === "assets" || s === "coding" || s === "revising";

export function GameWorkspace({ id, tab, onTab }: { id?: string | undefined; tab: WorkspaceTab; onTab: (tab: WorkspaceTab) => void }) {
  const fetchGame = useServerFn(getGame);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["game", id], enabled: !!id, queryFn: () => { if (!id) throw new Error("缺少游戏 id"); return fetchGame({ data: { id } }); },
    refetchInterval: q => (busy(q.state.data?.game.status) ? 3000 : false),
  });
  const game = data?.game;
  const assets = data?.assets ?? [];
  const planned = game?.design?.assets.length ?? 0;

  const design = useServerFn(generateDesign), asset = useServerFn(generateAsset), code = useServerFn(generateCode), revise = useServerFn(reviseGame), restore = useServerFn(restoreGameVersion), retry = useServerFn(retryGame);
  const running = useRef<string | null>(null);
  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["game", id] }),
      qc.invalidateQueries({ queryKey: gameListKey }),
    ]);
  };

  // Drive the generation pipeline one step at a time from the browser.
  useEffect(() => {
    if (!game || !id) return;
    const step = nextStep(game.status, assets.length, planned);
    if (!step) return;
    const key = `${game.status}-${step.step}-${"index" in step ? step.index : ""}`;
    if (running.current === key) return;
    running.current = key;
    const call = step.step === "design" ? design({ data: { id } }) : step.step === "asset" ? asset({ data: { id, index: step.index } }) : code({ data: { id } });
    void call.finally(() => { void refresh(); });
  }, [game?.status, assets.length, planned, id]);

  const [sceneSlot, setSceneSlot] = useState<HTMLSpanElement | null>(null);
  const [chatOpen, setChatOpen] = useState(true);
  const [agent, setAgent] = useState<"art" | "dev">("art");
  const [assetSelectionRequest, setAssetSelectionRequest] = useState(0);
  const selectCanvasAssets = () => {
    setAssetSelectionRequest(current => current + 1);
    onTab("canvas");
    if (window.innerWidth < 1024) setChatOpen(false);
  };
  const [referenceState, setReferenceState] = useState<{ gameId: string; art: CanvasReference[]; dev: CanvasReference[] }>({ gameId: "", art: [], dev: [] });
  const addReference = (reference: CanvasReference) => {
    if (!id) return;
    setReferenceState(current => {
      const scoped = current.gameId === id ? current : { gameId: id, art: [], dev: [] };
      return { ...scoped, [agent]: addCanvasReference(scoped[agent], reference) };
    });
    setChatOpen(true);
    toast.success(`已引用到${agent === "art" ? "游戏美术" : "游戏开发"}：${reference.name}`);
  };
  const removeReference = (referenceId: string) => setReferenceState(current => ({ ...current, [agent]: current[agent].filter(item => item.id !== referenceId) }));
  const addAllArtReferences = (references: CanvasReference[]) => {
    if (!id || !references.length) return;
    setReferenceState(current => {
      const scoped = current.gameId === id ? current : { gameId: id, art: [], dev: [] };
      return { ...scoped, [agent]: addCanvasReferences(scoped[agent], references) };
    });
    setChatOpen(true);
    toast.success(`已将 ${references.length} 个美术素材引用到${agent === "art" ? "游戏美术" : "游戏开发"}`);
  };
  const artReferences = referenceState.gameId === id ? referenceState.art : [];
  const devReferences = referenceState.gameId === id ? referenceState.dev : [];
  const handoff = () => {
    if (!id || !artReferences.length) return;
    setReferenceState(current => ({ ...current, dev: mergeHandoffReferences(current.dev, current.art) }));
    setAgent("dev"); setChatOpen(true);
    toast.success(`已将 ${artReferences.length} 个美术引用交给游戏开发`);
  };
  useEffect(() => { if (window.innerWidth < 1024) setChatOpen(false); }, []);
  const [assetKind, setAssetKind] = useState("全部");
  const [designEditOpen, setDesignEditOpen] = useState(false);
  const [localDesign, setLocalDesign] = useState<{ id: string; design: GameDesign } | null>(null);
  useEffect(() => {
    if (!id) return;
    let active = true;
    void get<GameDesign>(`artrail-design:${id}`).then(saved => { if (active && saved) setLocalDesign({ id, design: saved }); }).catch(() => {});
    return () => { active = false; };
  }, [id]);
  const shownDesign = withMoleLevels(id, localDesign && localDesign.id === id ? localDesign.design : game?.design);
  const requireId = () => { if (!id) throw new Error("缺少游戏 id"); return id; };
  const reviseM = useMutation({ mutationFn: (message: string) => revise({ data: { id: requireId(), message } }), onSettled: () => refresh() });
  const restoreM = useMutation({ mutationFn: (messageId: string) => restore({ data: { id: requireId(), messageId } }), onSettled: () => refresh() });
  const retryM = useMutation({ mutationFn: () => { running.current = null; return retry({ data: { id: requireId() } }); }, onSettled: () => refresh() });

  const download = (text: string, name: string) => { const url = URL.createObjectURL(new Blob([text], { type: "text/plain" })); const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url); };
  const designMd = useMemo(() => shownDesign ? `# ${shownDesign.title}\n\n${shownDesign.summary}\n\n${shownDesign.sections.map(s => `## ${s.heading}\n${s.body}`).join("\n\n")}${levelsMarkdown(shownDesign.levels ?? [])}` : "", [shownDesign]);

  if (!id) return <RecentGames />;
  if (isLoading) return <div className="flex h-dvh items-center justify-center bg-surface-deep text-muted-foreground"><Loader2 className="animate-spin" /></div>;
  if (!game) return <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-surface-deep"><p>找不到这个游戏。</p><Button asChild><Link to="/build" search={{ mode: "build" }}>去创建游戏</Link></Button></div>;

  const status = <StatusBadge status={game.status} done={assets.length} planned={planned} />;
  const pending = (label: string) => <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-sm text-muted-foreground">{game.status === "error" ? <><AlertCircle className="text-destructive" /><p>{game.error}</p><Button size="sm" onClick={() => retryM.mutate()} disabled={retryM.isPending}><RotateCcw />重试</Button></> : <><Loader2 className="animate-spin" /><p>{label}</p></>}</div>;
  const filtered = assets.filter(a => assetKind === "全部" || a.kind === assetKind);

  return <div className="flex h-dvh flex-col overflow-hidden bg-surface-deep text-foreground">
    <div className="relative flex min-h-0 flex-1">
      <aside aria-label="Agent 会话" className={`${chatOpen ? "flex" : "hidden"} absolute inset-y-0 left-0 z-20 w-full min-w-0 flex-col border-r border-border bg-background md:w-[360px] lg:static lg:w-[clamp(340px,27%,420px)] lg:shrink-0`}>
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-3 text-sm font-medium"><Button asChild size="icon" variant="ghost" className="size-8 shrink-0"><Link to="/build" search={{ mode: "build" }} aria-label="返回构建"><ArrowLeft /></Link></Button><span className="flex shrink-0 items-center gap-2"><MessageSquare className="size-4" />对话</span><span className="min-w-0 flex-1 truncate text-xs font-normal text-muted-foreground" title={game.title}>{game.title}</span><Button variant="ghost" size="icon" className="size-7 shrink-0" title="收起会话" aria-label="收起会话" onClick={() => setChatOpen(false)}><PanelLeftClose /></Button></div>
        <div role="tablist" aria-label="Agent 类型" className="grid shrink-0 grid-cols-2 gap-1 border-b border-border p-2">{(["art", "dev"] as const).map(kind => <Button key={kind} id={`agent-tab-${kind}`} role="tab" aria-controls={`agent-panel-${kind}`} aria-selected={agent === kind} variant={agent === kind ? "secondary" : "ghost"} size="sm" className="gap-2 text-xs" onClick={() => setAgent(kind)} onKeyDown={event => { if (event.key === "ArrowRight" || event.key === "ArrowLeft") { event.preventDefault(); const next = kind === "art" ? "dev" : "art"; setAgent(next); document.getElementById(`agent-tab-${next}`)?.focus(); } }} tabIndex={agent === kind ? 0 : -1}>{kind === "art" ? <Image className="size-3.5" /> : <Code2 className="size-3.5" />}{kind === "art" ? "游戏美术" : "游戏开发"}</Button>)}</div>
        <div key={`${id}-dev`} id="agent-panel-dev" role="tabpanel" aria-labelledby="agent-tab-dev" className={agent === "dev" ? "flex min-h-0 flex-1 flex-col" : "hidden"}><GameDevAgent references={devReferences} onRemoveReference={referenceId => setReferenceState(current => ({ ...current, dev: current.dev.filter(item => item.id !== referenceId) }))} onCanvas={selectCanvasAssets} onArt={() => setAgent("art")} onReplaceReferences={items => setReferenceState(current => ({ ...current, gameId: id, dev: items }))} /></div>
        <div key={`${id}-art`} id="agent-panel-art" role="tabpanel" aria-labelledby="agent-tab-art" className={agent === "art" ? "flex min-h-0 flex-1 flex-col" : "hidden"}>
        <div className="shrink-0 border-b border-border px-4 py-3"><p className="flex items-center gap-2 text-xs text-muted-foreground"><Sparkles className="size-4 text-primary" />游戏设计 · 整体页面 · 美术风格</p><div className="mt-2 flex gap-1">{[{ label: "游戏设计", view: "design" }, { label: "整体页面", view: "canvas" }, { label: "美术资产", view: "assets" }].map(item => <Button key={item.label} variant="ghost" size="sm" className="h-7 px-2 text-[11px]" onClick={() => { onTab(item.view as WorkspaceTab); if (window.innerWidth < 1024) setChatOpen(false); }}>{item.label}</Button>)}</div><Button variant="outline" size="sm" className="mt-2 h-8 w-full justify-between text-xs" disabled={!artReferences.length} onClick={handoff}><span className="flex items-center gap-2"><Layers className="size-3.5" />交给游戏开发{artReferences.length ? ` · ${artReferences.length}` : ""}</span><ArrowUp className="size-3.5 rotate-90" /></Button></div>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 text-sm [overflow-wrap:anywhere]">
          {(() => {
            const currentId = [...data.messages].reverse().find(x => x.code && x.code === game.code)?.id;
            const prevId = [...data.messages].reverse().find(x => x.code && x.code !== game.code)?.id;
            return data.messages.map(m => <GameChatMessage key={m.id} m={m} current={!!m.code && m.id === currentId} canRestore={game.status === "ready"} restoring={restoreM.isPending && restoreM.variables === (m.id === currentId ? prevId : m.id)} onRestore={() => restoreM.mutate(m.id)} onUndo={m.id === currentId && prevId ? () => restoreM.mutate(prevId) : undefined} />);
          })()}
          {(busy(game.status) || game.status === "error") && <div className="space-y-2 border-l border-border pl-3 text-xs text-muted-foreground">
            <Step done={!!game.design} active={game.status === "designing"}>设计文档</Step>
            <Step done={planned > 0 && assets.length >= planned} active={game.status === "assets"}>美术资产 {planned ? `${assets.length}/${planned}` : ""}</Step>
            <Step done={!!game.code} active={game.status === "coding" || game.status === "revising"}>游戏代码</Step>
            {game.status === "error" && <p className="text-destructive">{game.error}</p>}
          </div>}
        </div>
        <GameChatComposer key={id} artWorkspace references={artReferences} onRemoveReference={removeReference} ready={game.status === "ready" && !reviseM.isPending} onSubmit={message => reviseM.mutate(message)} />
        </div>
      </aside>
      <main aria-label="游戏创作区域" className="relative z-0 flex min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <header aria-label="游戏创作工具栏" className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-3">
          <div className={chatOpen ? "flex shrink-0 items-center gap-2 lg:hidden" : "flex min-w-0 shrink-0 items-center gap-2"}>{!chatOpen && <Button asChild size="icon" variant="ghost" className="size-8"><Link to="/build" search={{ mode: "build" }} aria-label="返回构建"><ArrowLeft /></Link></Button>}<Button variant="ghost" size="icon" className="size-8 shrink-0" aria-label="展开会话" title="展开会话" onClick={() => setChatOpen(true)}><PanelLeftOpen /></Button>{!chatOpen && <span className="hidden max-w-[180px] truncate text-sm font-medium xl:block">{game.title}</span>}</div>
          <nav aria-label="游戏工作区视图" className="flex min-w-0 flex-1 items-center overflow-x-auto [scrollbar-width:none]">{tabs.map(t => <Button key={t.id} variant={tab === t.id ? "secondary" : "ghost"} size="sm" className="h-7 shrink-0 gap-1.5 px-2 text-xs" aria-current={tab === t.id ? "page" : undefined} onClick={() => onTab(t.id)}><t.icon className="size-3.5" />{t.label}</Button>)}</nav>
          <span className="hidden shrink-0 2xl:inline">{status}</span>
          <div className="flex shrink-0 items-center gap-1.5"><span ref={setSceneSlot} className="contents" /><Button variant={tab === "settings" ? "secondary" : "outline"} size="icon" className="size-8 shrink-0" aria-label="游戏设置" title="设置" onClick={() => onTab("settings")}><Settings className="size-4" /></Button><Button size="sm" variant="secondary" disabled={!game.code} onClick={() => onTab("game")}><Play />试玩</Button><GamePublishDialog gameId={game.id} title={game.title} hasCode={!!game.code} /><GamePrdDialog /></div>
        </header>
        {tab === "game" && (game.code ? <GameScenePreview key={game.updated_at} gameId={game.id} title={game.title} code={game.code} updatedAt={game.updated_at} sceneSlot={sceneSlot} /> : pending(statusLabel[game.status] ?? ""))}
        {tab === "canvas" && <GameAssetCanvas key={`${id}-canvas`} gameId={id} assets={assets} selectionRequest={assetSelectionRequest} onReferenceAll={addAllArtReferences} onReference={reference => addReference(reference.id === "design" && shownDesign ? { ...reference, name: shownDesign.title, content: designMd } : reference)} editingDesign={designEditOpen}>
          <Button variant="ghost" aria-label="编辑游戏设计文档" disabled={!shownDesign} className="block h-auto w-full max-w-[320px] whitespace-normal rounded-lg border border-border bg-card p-3 text-left" onClick={() => setDesignEditOpen(true)}><span className="mb-3 flex items-center gap-2 text-xs text-muted-foreground"><FileText />游戏设计文档</span><span className="block space-y-2 rounded bg-surface-deep p-4 text-xs leading-relaxed">{shownDesign ? <><span className="block font-semibold">{shownDesign.title}</span><span className="line-clamp-6 block font-normal">{shownDesign.summary}</span><span className="block border-t border-border pt-2 text-muted-foreground">关卡配置表 · {shownDesign.levels?.length ?? 0} 关</span></> : <span className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-3 animate-spin" />撰写中…</span>}</span></Button>
        </GameAssetCanvas>}
        {tab === "design" && (shownDesign ? <div className="min-h-0 flex-1 overflow-y-auto"><div className="sticky top-0 flex justify-end gap-2 bg-background p-3"><Button variant="ghost" size="sm" onClick={() => setDesignEditOpen(true)}><FileText />编辑文档</Button><Button variant="ghost" size="icon" aria-label="下载设计文档" title="下载设计文档" onClick={() => download(designMd, "game-design.md")}><Download /></Button></div><article className="mx-auto max-w-[760px] px-6 pb-12"><h1 className="mb-3 text-2xl font-semibold">{shownDesign.title}</h1><p className="mb-8 text-sm text-muted-foreground">{shownDesign.summary}</p>{shownDesign.sections.map((s, i) => <section key={i} className="mb-8"><h2 className="mb-3 text-lg font-semibold">{i + 1}. {s.heading}</h2><p className="whitespace-pre-wrap text-sm leading-7 text-foreground/80">{s.body}</p></section>)}<GameLevelTable levels={shownDesign.levels ?? []} /></article></div> : pending(statusLabel["designing"] ?? ""))}
        {tab === "assets" && (assets.length ? <GameAssetCanvas key={`${id}-assets`} gameId={id} assets={assets} onReference={addReference} onReferenceAll={addAllArtReferences} visibleKind={assetKind} filters={["全部", ...new Set(assets.map(a => a.kind))].map(k => <Button key={k} size="sm" variant={assetKind === k ? "secondary" : "ghost"} onClick={() => setAssetKind(k)}>{k}</Button>)} /> : pending(statusLabel["assets"] ?? ""))}
        {tab === "code" && (game.code ? <div className="flex min-h-0 flex-1 flex-col"><div className="flex items-center justify-between border-b border-border px-4 py-2 text-xs"><span>index.html</span><Button variant="ghost" size="sm" onClick={() => { if (game.code) download(game.code, "index.html"); }}><Download />下载</Button></div><pre className="min-h-0 flex-1 overflow-auto p-4 text-xs leading-5"><code>{game.code}</code></pre></div> : pending(statusLabel["coding"] ?? ""))}
        {tab === "multiplayer" && <MultiplayerPanel key={game.id} gameId={game.id} title={game.title} hasCode={!!game.code} />}
        {tab === "settings" && <GameSettings initialName={game.title} />}
      </main>

    </div>
    {designEditOpen && shownDesign && <GameDesignEditor design={shownDesign} onClose={() => setDesignEditOpen(false)} onSave={async updated => { await set(`artrail-design:${id}`, updated); setLocalDesign({ id, design: updated }); }} />}
  </div>;
}

function Step({ done, active, children }: { done: boolean; active: boolean; children: React.ReactNode }) {
  return <p className={`flex items-center gap-2 ${active ? "text-foreground" : ""}`}>{done ? <Check className="size-3" /> : active ? <Loader2 className="size-3 animate-spin" /> : <span className="size-3" />}{children}</p>;
}

function StatusBadge({ status, done, planned }: { status: string; done: number; planned: number }) {
  return <span className="inline-flex items-center gap-1 rounded border border-border px-2 py-0.5 text-[11px] text-muted-foreground">{busy(status) && <Loader2 className="size-3 animate-spin" />}{statusLabel[status]}{status === "assets" && planned ? ` ${done}/${planned}` : ""}</span>;
}

function RecentGames() {
  const { data, isLoading } = useQuery(gameListOptions());
  return <div className="min-h-dvh bg-surface-deep p-6 text-foreground"><div className="mx-auto max-w-3xl"><div className="mb-6 flex items-center justify-between"><h1 className="text-xl font-semibold">我的游戏</h1><Button asChild><Link to="/build" search={{ mode: "build" }}>创建新游戏</Link></Button></div>
    {isLoading ? <Loader2 className="animate-spin" /> : !data?.length ? <p className="text-sm text-muted-foreground">还没有游戏，去构建页描述你的想法吧。</p> : <ul className="space-y-2">{data.map(g => <li key={g.id}><Link to="/game" search={{ id: g.id, tab: "game", prompt: "", project: "ArTrail" }} className="flex items-center justify-between rounded-lg bg-card p-4 hover:bg-secondary"><span>{g.title}</span><span className="text-xs text-muted-foreground">{statusLabel[g.status]}</span></Link></li>)}</ul>}
  </div></div>;
}
