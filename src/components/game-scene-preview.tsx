import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { Camera, Check, ChevronDown, ChevronRight, Copy, ExternalLink, Eye, EyeOff, Layers2, ListTree, Maximize, Minimize, MonitorSmartphone, MousePointerClick, RefreshCw, RotateCcw, Search, Share2, SlidersHorizontal, Smartphone, Square, Video, X } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { recordDisplay, snapshotDisplay, type CaptureFailure } from "@/lib/display-capture";
import { captureFileName, fitScale, formatClock, isPreviewHost, MAX_RECORD_SECONDS, parsePreviewEvent, playUrl, previewDevices, type Region } from "@/lib/game-preview";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { clampScenePatch, countSceneNodes, filterSceneTree, findSceneNode, MAX_SCENE_TEXT, parseScenePick, parseSceneTree, sceneAncestors, SCENE_HOST, sceneRows, withReadableImages, withSceneBridge, type SceneNode, type ScenePatch } from "@/lib/scene-tree";

type NumberKey = Exclude<keyof ScenePatch, "visible" | "text">;

function NumberField({ label, value, step = 1, onCommit }: { label: string; value: number; step?: number; onCommit: (value: number) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const shown = String(Math.round(value * 1000) / 1000);
  const [draft, setDraft] = useState(shown);
  useEffect(() => { if (document.activeElement !== ref.current) setDraft(shown); }, [shown]);
  return <input ref={ref} type="number" inputMode="decimal" step={step} aria-label={label} value={draft} className="h-7 w-full min-w-0 rounded-md border border-input bg-background px-2 text-xs tabular-nums outline-hidden focus-visible:ring-2 focus-visible:ring-ring" onChange={event => { const text = event.target.value; setDraft(text); const next = Number(text); if (text.trim() !== "" && Number.isFinite(next)) onCommit(next); }} onBlur={() => setDraft(shown)} />;
}

function TextField({ value, onCommit }: { value: string; onCommit: (value: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState(value);
  useEffect(() => { if (document.activeElement !== ref.current) setDraft(value); }, [value]);
  return <textarea ref={ref} aria-label="文字内容" rows={3} maxLength={MAX_SCENE_TEXT} value={draft} placeholder="输入要显示的文字" className="w-full min-w-0 resize-y rounded-md border border-input bg-background px-2 py-1.5 text-xs leading-relaxed outline-hidden focus-visible:ring-2 focus-visible:ring-ring" onChange={event => { setDraft(event.target.value); onCommit(event.target.value); }} onBlur={() => setDraft(value)} />;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return <section><button type="button" aria-expanded={open} className="flex w-full items-center gap-1.5 rounded-md bg-muted px-2 py-1.5 text-xs font-medium" onClick={() => setOpen(value => !value)}>{open ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}{title}</button>{open && <div className="space-y-2 px-2 py-2.5">{children}</div>}</section>;
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => <div className="grid grid-cols-[84px_minmax(0,1fr)] items-center gap-2 text-xs"><span className="text-muted-foreground">{label}</span><div className="flex min-w-0 items-center gap-1.5">{children}</div></div>;
const Axis = ({ name }: { name: string }) => <span className="shrink-0 text-[11px] font-semibold text-link">{name}</span>;

/** Game preview with a scene tree read from the running game and preview-only property edits. */
export function GameScenePreview({ gameId, title, code, updatedAt, sceneSlot }: { gameId: string; title: string; code: string; updatedAt: string; sceneSlot?: HTMLElement | null }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [reloads, setReloads] = useState(0);
  const [barHidden, setBarHidden] = useState(false);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [fullscreen, setFullscreen] = useState(false);
  const [recording, setRecording] = useState<"frame" | "display" | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [link, setLink] = useState("");
  const [previewHost, setPreviewHost] = useState(false);
  const [copied, setCopied] = useState(false);
  const pendingShot = useRef(0);
  const displayRecorder = useRef<{ stop: () => void } | null>(null);
  const device = previewDevices.find(item => item.id === deviceId) ?? null;
  const scale = device ? fitScale(box, device) : 1;
  const srcDoc = useMemo(() => withSceneBridge(withReadableImages(code)), [code]);
  const [open, setOpen] = useState(false);
  const [nodes, setNodes] = useState<SceneNode[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [query, setQuery] = useState("");
  const [picking, setPicking] = useState(true);
  const tree = useRef<HTMLDivElement>(null);

  const send = useCallback((message: Record<string, unknown>) => { frame.current?.contentWindow?.postMessage({ source: SCENE_HOST, ...message }, "*"); }, []);
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!frame.current || event.source !== frame.current.contentWindow) return;
      const next = parseSceneTree(event.data);
      if (next) { setNodes(next); return; }
      const picked = parseScenePick(event.data);
      if (picked) { setSelectedId(picked); setQuery(""); return; }
      const capture = parsePreviewEvent(event.data);
      if (capture) onCapture.current(capture);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  useEffect(() => { setNodes(null); setSelectedId(null); }, [srcDoc, reloads]);

  useEffect(() => { setLink(playUrl(window.location.origin, gameId)); setPreviewHost(isPreviewHost(window.location.hostname)); }, [gameId]);
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setBox({ width: element.clientWidth, height: element.clientHeight }));
    observer.observe(element);
    const onFullscreen = () => setFullscreen(document.fullscreenElement === element);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => { observer.disconnect(); document.removeEventListener("fullscreenchange", onFullscreen); };
  }, []);

  const save = (blob: Blob, extension: string) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = captureFileName(title, extension, new Date()); anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const region = (): Region => { const rect = (frame.current ?? stage.current)?.getBoundingClientRect(); return rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : { left: 0, top: 0, width: 0, height: 0 }; };
  const explain = (failure: CaptureFailure, what: string) => toast.error(failure === "unsupported" ? `这台设备的浏览器不支持${what}这款游戏的画面，请在电脑上用 Chrome 或 Edge 重试。` : `没有获得屏幕共享许可，${what}已取消。`);
  const stopClock = () => { setRecording(null); setSeconds(0); };
  // Games that draw images without cross-origin permission lock their canvas: fall back to sharing this tab.
  const shotFallback = async () => {
    const result = await snapshotDisplay(region);
    if (typeof result === "string") { explain(result, "截图"); return; }
    save(result, "png"); toast.success("截图已保存到下载");
  };
  const recordFallback = async () => {
    const result = await recordDisplay(region, clip => { displayRecorder.current = null; stopClock(); if (clip) { save(clip, "webm"); toast.success("录屏已保存到下载"); } else toast.error("没有录到画面，请重试。"); });
    if (typeof result === "string") { explain(result, "录制"); return; }
    displayRecorder.current = result; setSeconds(0); setRecording("display");
  };
  const onCapture = useRef((_: NonNullable<ReturnType<typeof parsePreviewEvent>>) => {});
  onCapture.current = capture => {
    if (capture.kind === "shot" || capture.kind === "shot-failed") {
      if (!pendingShot.current) return;
      window.clearTimeout(pendingShot.current); pendingShot.current = 0;
      if (capture.kind === "shot") void fetch(capture.url).then(response => response.blob()).then(blob => { save(blob, "png"); toast.success("截图已保存到下载"); }, () => toast.error("截图保存失败，请重试。"));
      else void shotFallback();
    } else if (capture.kind === "clip-started") { setSeconds(0); setRecording("frame"); }
    else if (capture.kind === "clip") { stopClock(); save(new Blob([capture.buffer], { type: capture.mime }), "webm"); toast.success("录屏已保存到下载"); }
    else if (recording === "frame") { stopClock(); toast.error("录屏没有保存成功，请重试。"); }
    else void recordFallback();
  };
  const screenshot = () => {
    if (pendingShot.current) return;
    pendingShot.current = window.setTimeout(() => { pendingShot.current = 0; void shotFallback(); }, 1500);
    send({ type: "capture" });
  };
  const stopRecording = useCallback(() => { if (displayRecorder.current) displayRecorder.current.stop(); else send({ type: "record", on: false }); }, [send]);
  const toggleRecording = () => { if (recording) stopRecording(); else send({ type: "record", on: true }); };
  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setSeconds(value => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recording]);
  useEffect(() => { if (recording && seconds >= MAX_RECORD_SECONDS) stopRecording(); }, [recording, seconds, stopRecording]);
  useEffect(() => () => { displayRecorder.current?.stop(); window.clearTimeout(pendingShot.current); }, []);

  const reload = () => { if (recording) stopRecording(); setReloads(value => value + 1); };
  const toggleFullscreen = () => { const element = stage.current; if (!element) return; if (document.fullscreenElement) void document.exitFullscreen(); else if (element.requestFullscreen) element.requestFullscreen().catch(() => toast.error("浏览器没有允许进入全屏。")); else toast.error("这台设备的浏览器不支持全屏。"); };
  const copyLink = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); window.setTimeout(() => setCopied(false), 1600); toast.success("试玩链接已复制"); } catch { toast.error("复制失败，请手动复制链接。"); } };
  const share = async () => {
    if (window.matchMedia("(pointer: coarse)").matches && typeof navigator.share === "function") { try { await navigator.share({ title, url: link }); } catch { /* the visitor closed the share sheet */ } return; }
    await copyLink();
  };

  const selected = nodes ? findSceneNode(nodes, selectedId) : undefined;
  useEffect(() => { if (selectedId && nodes && !selected) setSelectedId(null); }, [nodes, selected, selectedId]);
  // A node picked in the game may sit inside collapsed parents: open the path and bring its row into view.
  useEffect(() => {
    if (!selectedId || !nodes) return;
    const path = sceneAncestors(nodes, selectedId);
    setCollapsed(current => path.some(id => current.has(id)) ? new Set([...current].filter(id => !path.includes(id))) : current);
  }, [selectedId, nodes]);
  const rows = useMemo(() => sceneRows(filterSceneTree(nodes ?? [], query), collapsed, query.trim() !== ""), [nodes, query, collapsed]);
  const total = nodes ? countSceneNodes(nodes) : 0;

  const selectedShown = rows.some(row => row.node.id === selectedId);
  useEffect(() => { if (selectedShown) tree.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }); }, [selectedId, selectedShown]);

  const select = (id: string | null) => { setSelectedId(id); send({ type: "select", id }); };
  const toggle = () => { if (open) { select(null); send({ type: "pick", on: false }); setOpen(false); } else { setOpen(true); send({ type: "request" }); send({ type: "pick", on: picking }); } };
  const togglePicking = () => { send({ type: "pick", on: !picking }); setPicking(!picking); };
  const patch = (value: ScenePatch) => { if (selected) send({ type: "patch", id: selected.id, patch: clampScenePatch(value) }); };
  const field = (key: NumberKey, label: string, step?: number) => selected && <NumberField key={`${selected.id}-${key}`} label={label} value={selected[key]} {...(step ? { step } : {})} onCommit={value => patch({ [key]: value })} />;
  const flip = (id: string) => setCollapsed(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  const sceneButton = <Button type="button" size="sm" variant={open ? "default" : "outline"} aria-pressed={open} className="h-8 shrink-0 gap-1.5 px-2.5 text-xs" onClick={toggle}><ListTree className="size-3.5" />场景树</Button>;
  const frameStyle = device ? { width: device.width, height: device.height, transform: `scale(${scale})`, transformOrigin: "top left" } : undefined;

  return <div className="flex min-h-0 w-full flex-1 flex-col">
    {sceneSlot ? createPortal(sceneButton, sceneSlot) : null}
    {!barHidden && <div role="toolbar" aria-label="试玩工具栏" className="flex h-11 shrink-0 items-center gap-1.5 overflow-x-auto border-b border-border bg-background px-3 [scrollbar-width:none]">
      {sceneSlot ? null : sceneButton}
      <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{device ? `${device.label} · ${device.hint}${scale < 1 ? ` · ${Math.round(scale * 100)}%` : ""}` : ""}</span>
      <Button type="button" variant="outline" size="icon" className="size-8 shrink-0" aria-label="重新开始试玩" title="重新开始试玩" onClick={reload}><RefreshCw className="size-4" /></Button>
      <Popover>
        <PopoverTrigger asChild><Button type="button" variant="secondary" size="sm" className="h-8 shrink-0 gap-1.5 px-2.5 text-xs"><Smartphone className="size-4" />真机自测</Button></PopoverTrigger>
        <PopoverContent align="end" className="w-[min(320px,calc(100vw-1.5rem))] space-y-3 p-4">
          <div><h3 className="text-sm font-semibold">真机自测</h3><p className="mt-1 text-xs leading-relaxed text-muted-foreground">用手机相机或微信扫码，直接在真机上试玩。</p><p className="mt-1 text-xs text-muted-foreground">当前版本 <span className="text-foreground">已同步 · {new Date(updatedAt).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span></p></div>
          <div className="grid place-items-center rounded-lg border border-border bg-[#ffffff] p-4">{link ? <QRCodeSVG value={link} size={176} marginSize={0} bgColor="#ffffff" fgColor="#000000" title="真机试玩二维码" /> : <div className="size-44" />}</div>
          <div className="flex items-center gap-1.5"><code className="min-w-0 flex-1 truncate rounded-md bg-muted px-2 py-1.5 text-[11px]" title={link}>{link}</code><Button type="button" variant="outline" size="icon" className="size-8 shrink-0" aria-label="复制试玩链接" title="复制试玩链接" onClick={() => void copyLink()}>{copied ? <Check className="size-4" /> : <Copy className="size-4" />}</Button><Button asChild variant="outline" size="icon" className="size-8 shrink-0"><a href={link} target="_blank" rel="noreferrer" aria-label="在新标签页打开试玩" title="在新标签页打开试玩"><ExternalLink className="size-4" /></a></Button></div>
          <p className="text-[11px] leading-relaxed text-muted-foreground">每次修改保存后，二维码打开的就是最新版本，无需手动上传。{previewHost ? "你现在用的是预览地址，手机打开时可能需要先登录；应用发布后，在正式地址里扫码最稳。" : ""}</p>
        </PopoverContent>
      </Popover>
      <Button type="button" variant="outline" size="icon" className="size-8 shrink-0" aria-label="隐藏工具栏" title="隐藏工具栏，专注试玩" onClick={() => setBarHidden(true)}><EyeOff className="size-4" /></Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button type="button" variant={device ? "secondary" : "outline"} size="icon" className="size-8 shrink-0" aria-label="切换试玩设备" title="切换试玩设备"><MonitorSmartphone className="size-4" /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuLabel className="text-xs text-muted-foreground">试玩设备</DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => setDeviceId(null)} className="gap-2 text-xs"><span className="flex-1">自适应窗口</span>{!device && <Check className="size-3.5" />}</DropdownMenuItem>
          {previewDevices.map(item => <DropdownMenuItem key={item.id} onSelect={() => setDeviceId(item.id)} className="gap-2 text-xs"><span className="flex-1">{item.label}</span><span className="tabular-nums text-muted-foreground">{item.hint}</span>{device?.id === item.id && <Check className="size-3.5" />}</DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu>
      <Button type="button" variant="outline" size="icon" className="size-8 shrink-0" aria-label="截图" title="截图并保存为图片" onClick={screenshot}><Camera className="size-4" /></Button>
      <Button type="button" variant={recording ? "destructive" : "outline"} size={recording ? "sm" : "icon"} aria-pressed={!!recording} className={recording ? "h-8 shrink-0 gap-1.5 px-2.5 text-xs tabular-nums" : "size-8 shrink-0"} aria-label={recording ? "停止录屏" : "录屏"} title={recording ? "停止并保存录屏" : `录屏（最长 ${MAX_RECORD_SECONDS} 秒）`} onClick={toggleRecording}>{recording ? <><Square className="size-3.5" />{formatClock(seconds)}</> : <Video className="size-4" />}</Button>
      <Button type="button" variant="outline" size="icon" className="size-8 shrink-0" aria-label="全屏试玩" title="全屏试玩" onClick={toggleFullscreen}><Maximize className="size-4" /></Button>
      <Button type="button" variant="outline" size="icon" className="size-8 shrink-0" aria-label="分享试玩链接" title="分享试玩链接" onClick={() => void share()}><Share2 className="size-4" /></Button>
    </div>}
    <div ref={stage} className="relative flex min-h-0 w-full flex-1 flex-col bg-black">
    {device
      ? <div className="grid min-h-0 flex-1 place-items-center overflow-hidden"><div className="overflow-hidden rounded-xl ring-1 ring-border" style={{ width: device.width * scale, height: device.height * scale }}><iframe key={reloads} ref={frame} title={`${title} 试玩`} sandbox="allow-scripts allow-pointer-lock" srcDoc={srcDoc} onLoad={() => { if (open) send({ type: "pick", on: picking }); }} className="block border-0 bg-black" style={frameStyle} /></div></div>
      : <iframe key={reloads} ref={frame} title={`${title} 试玩`} sandbox="allow-scripts allow-pointer-lock" srcDoc={srcDoc} onLoad={() => { if (open) send({ type: "pick", on: picking }); }} className="min-h-0 w-full flex-1 border-0 bg-black" />}
    {(barHidden || fullscreen) && <div className="absolute right-3 top-3 z-20 flex gap-1.5">
      {barHidden && !fullscreen && <Button type="button" variant="secondary" size="icon" className="size-8 opacity-70 shadow-md hover:opacity-100" aria-label="显示工具栏" title="显示工具栏" onClick={() => setBarHidden(false)}><Eye className="size-4" /></Button>}
      {fullscreen && <Button type="button" variant="secondary" size="icon" className="size-8 opacity-70 shadow-md hover:opacity-100" aria-label="退出全屏" title="退出全屏" onClick={toggleFullscreen}><Minimize className="size-4" /></Button>}
    </div>}
    {open && <section aria-label="场景树" className="absolute left-3 top-3 z-10 flex max-h-[min(560px,calc(100%-1.5rem))] w-[min(320px,calc(100%-1.5rem))] flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl max-sm:max-h-[42%]">
      <header className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2 text-sm font-medium"><Layers2 className="size-4 text-link" /><span className="min-w-0 flex-1">场景树{nodes ? <span className="ml-1.5 text-xs font-normal text-muted-foreground">{total} 个节点</span> : null}</span><Button type="button" variant={picking ? "default" : "outline"} size="sm" aria-pressed={picking} title={picking ? "点击游戏画面选中节点；关闭后可继续试玩" : "开启后点击游戏画面选中节点"} className="h-7 gap-1 px-2 text-[11px]" onClick={togglePicking}><MousePointerClick className="size-3.5" />画面点选</Button><Button type="button" variant="ghost" size="icon" className="size-7" aria-label="关闭场景树" onClick={toggle}><X /></Button></header>
      <div className="shrink-0 border-b border-border p-2"><label className="flex h-8 items-center gap-2 rounded-md border border-input bg-background px-2 text-xs"><Search className="size-3.5 shrink-0 text-muted-foreground" /><input aria-label="搜索节点" placeholder="搜索节点" value={query} onChange={event => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent outline-hidden placeholder:text-muted-foreground" /></label></div>
      <div ref={tree} role="tree" aria-label="场景节点" className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {!nodes ? <p role="status" className="p-4 text-center text-xs text-muted-foreground">正在读取游戏场景…</p> : !rows.length ? <p className="p-4 text-center text-xs text-muted-foreground">没有匹配的节点</p> : rows.map(({ node, depth, hasChildren, expanded }) => {
          const active = node.id === selectedId;
          return <div key={node.id} role="treeitem" aria-level={depth + 1} aria-selected={active} {...(hasChildren ? { "aria-expanded": expanded } : {})} className="flex items-center" style={{ paddingLeft: depth * 14 }}>
            {hasChildren ? <button type="button" aria-label={`${expanded ? "折叠" : "展开"} ${node.name}`} disabled={query.trim() !== ""} className="grid size-6 shrink-0 place-items-center rounded text-muted-foreground hover:text-foreground" onClick={() => flip(node.id)}>{expanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}</button> : <span className="size-6 shrink-0" />}
            <button type="button" aria-label={`选择节点：${node.name}`} className={`flex h-7 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-left text-xs ${active ? "bg-primary text-primary-foreground" : "hover:bg-muted"} ${node.visible ? "" : "opacity-50"}`} onClick={() => select(active ? null : node.id)}><Layers2 className={`size-3.5 shrink-0 ${active ? "" : "text-link"}`} /><span className="min-w-0 flex-1 truncate">{node.name}</span>{node.edited && <span title="已在本次预览中调整" className="size-1.5 shrink-0 rounded-full bg-create" />}</button>
          </div>;
        })}
      </div>
      <p className="shrink-0 border-t border-border bg-muted/50 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">{picking ? "点击游戏画面即可选中节点，关闭「画面点选」后可继续试玩。" : "画面点选已关闭，可正常试玩。"}调整只作用于本次试玩，不会改动游戏代码。</p>
    </section>}
    {open && selected && <section aria-label="属性设置" className="absolute right-3 top-3 z-10 flex max-h-[calc(100%-1.5rem)] w-[min(320px,calc(100%-1.5rem))] flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl max-sm:bottom-3 max-sm:top-auto max-sm:max-h-[46%]">
      <header className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2 text-sm font-medium"><SlidersHorizontal className="size-4 text-link" /><span className="flex-1">属性设置</span><Button type="button" variant="ghost" size="icon" className="size-7" aria-label="关闭属性设置" onClick={() => select(null)}><X /></Button></header>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
        <div className="flex items-center gap-2 border-b border-border px-1 pb-2 text-xs"><span className="min-w-0 flex-1 truncate font-medium" title={selected.name}>{selected.name}</span><span className="shrink-0 tabular-nums text-muted-foreground">{selected.width} × {selected.height}</span></div>
        <Section title="文字">
          {selected.text !== null ? <TextField key={selected.id} value={selected.text} onCommit={text => patch({ text })} /> : <p className="text-[11px] leading-relaxed text-muted-foreground">此节点没有可修改的文字。画在游戏画面里的文字不是独立节点，无法在这里修改。</p>}
        </Section>
        <Section title="变换">
          <Row label="位置偏移"><Axis name="X" />{field("x", "位置偏移 X")}<Axis name="Y" />{field("y", "位置偏移 Y")}</Row>
          <Row label="旋转 (Z)"><Axis name="Z" />{field("rotation", "旋转 Z")}</Row>
          <Row label="缩放"><Axis name="X" />{field("scaleX", "缩放 X", 0.1)}<Axis name="Y" />{field("scaleY", "缩放 Y", 0.1)}</Row>
          <Row label="锚点 X (0–1)">{field("anchorX", "锚点 X", 0.1)}</Row>
          <Row label="锚点 Y (0–1)">{field("anchorY", "锚点 Y", 0.1)}</Row>
        </Section>
        <Section title="显示">
          <Row label="可见"><Switch aria-label="可见" checked={selected.visible} onCheckedChange={visible => patch({ visible })} /></Row>
          <Row label="不透明度">{field("opacity", "不透明度", 0.1)}</Row>
        </Section>
        <Button type="button" variant="outline" size="sm" className="h-8 w-full gap-1.5 text-xs" disabled={!selected.edited} onClick={() => send({ type: "reset", id: selected.id })}><RotateCcw className="size-3.5" />恢复此节点</Button>
      </div>
    </section>}
    </div>
  </div>;
}
