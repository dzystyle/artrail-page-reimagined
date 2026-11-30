import { useEffect, useId, useRef, useState } from "react";
import { ArrowUp, AtSign, Check, ChevronRight, Clipboard, FileText, Layers, Pencil, Slash, X, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ComposerAddMenu } from "@/components/composer-add-menu";
import type { LibraryAsset } from "@/lib/asset-library";
import type { CanvasReference } from "@/lib/canvas-references";
import { assetUses, canReviewDevelopment, createDevelopmentBrief, type AssetUse, type DevelopmentBrief } from "@/lib/game-agent-handoff";

const commands = [
  { name: "/goal", label: "", group: "命令", description: "keep working until an objective is met [pause|resume|clear]" },
  { name: "/aigc-image", label: "图片生成", group: "技能", description: "生成二维静态图片、UI 位图，支持参考图生成、图片去背与静态图集编辑。" },
  { name: "/aigc-model", label: "3D 模型生成", group: "技能", description: "根据文字或参考图片生成独立模型，支持 GLB 模型检索、导入与场景搭建。" },
  { name: "/aigc-sprite-animation", label: "序列帧动画生成", group: "技能", description: "制作或编辑游戏序列帧动画，从图片、视频、已有帧或 atlas 出发组合生成。" },
  { name: "/aigc-video", label: "视频生成", group: "技能", description: "生成独立视频文件，用于游戏短片、过场、动态素材与展示视频。" },
];

type Props = { references: CanvasReference[]; onRemoveReference: (id: string) => void; onCanvas: () => void; onArt: () => void; onReplaceReferences: (references: CanvasReference[]) => void };
export function GameDevAgent({ references, onRemoveReference, onCanvas, onArt, onReplaceReferences }: Props) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [libraryAssets, setLibraryAssets] = useState<LibraryAsset[]>([]);
  const [uses, setUses] = useState<Record<string, AssetUse>>({});
  const [briefs, setBriefs] = useState<DevelopmentBrief[]>([]);
  const [review, setReview] = useState<DevelopmentBrief | null>(null);
  const [editing, setEditing] = useState<DevelopmentBrief | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [commandRange, setCommandRange] = useState<{ start: number; end: number } | null>(null);
  const [activeCommand, setActiveCommand] = useState(0);
  const menuId = useId();
  const menu = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const historyEnd = useRef<HTMLDivElement>(null);
  const filteredCommands = commands.filter(command => `${command.name} ${command.label}`.toLowerCase().includes(commandQuery.toLowerCase()));
  const detectCommand = (value: string, cursor: number) => {
    const match = /(?:^|\s)(\/[^\s/]*)$/.exec(value.slice(0, cursor));
    const token = match?.[1];
    setCommandOpen(!!token);
    setCommandQuery(token?.slice(1) ?? "");
    setCommandRange(token ? { start: cursor - token.length, end: cursor } : null);
    setActiveCommand(0);
  };
  const pickCommand = (value: string) => {
    const start = commandRange?.start ?? input.current?.selectionStart ?? text.length;
    const end = commandRange?.end ?? start;
    setText(`${text.slice(0, start)}${value} ${text.slice(end)}`);
    setCommandOpen(false);
    requestAnimationFrame(() => { input.current?.focus(); input.current?.setSelectionRange(start + value.length + 1, start + value.length + 1); });
  };
  useEffect(() => {
    if (commandOpen) menu.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: "nearest" });
  }, [activeCommand, commandOpen, commandQuery]);
  const confirm = () => {
    if (!review) return;
    setBriefs(current => [...current, review]); setReview(null); setText("");
    requestAnimationFrame(() => historyEnd.current?.scrollIntoView({ block: "nearest" }));
  };
  return <div className="flex min-h-0 flex-1 flex-col">
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-5">
      {!briefs.length && <section className="py-3">
        <div className="mb-4 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary"><Layers className="size-5" /></div>
        <h2 className="text-lg font-semibold">让美术资产进入游戏</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{references.length ? `已引用 ${references.length} 个资产，补充用途与玩法需求。` : "还没有引用资产。先选择游戏角色、场景或界面素材。"}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2"><Button variant="outline" size="sm" onClick={onCanvas}><AtSign className="size-4" />选择画布资产</Button><Button variant="ghost" size="sm" onClick={onArt}>返回游戏美术<ChevronRight className="size-3" /></Button></div>
      </section>}
      {briefs.map((brief, index) => <section key={brief.id} className="border-l-2 border-primary/40 pl-3">
        <div className="flex items-center gap-2 text-xs"><FileText className="size-3.5 text-primary" /><h3 className="font-medium">需求草稿 {index + 1}</h3><span className="ml-auto text-[11px] text-muted-foreground">未执行</span></div>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">{brief.text}</p>
        <div className="mt-3 space-y-1">{brief.assets.map(item => <div key={item.id} className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">{item.url ? <img src={item.url} alt="" className="size-6 rounded object-contain" /> : <FileText className="size-4 shrink-0" />}<span className="min-w-0 flex-1 truncate">{item.name}</span><span className="shrink-0">{item.use}</span></div>)}</div>
        <Button variant="ghost" size="sm" className="mt-2 h-7 px-0 text-xs text-muted-foreground" onClick={() => setEditing(brief)}><Pencil className="size-3.5" />再次编辑</Button>
      </section>)}
      <div ref={historyEnd} />
    </div>
    <form aria-label="游戏开发需求输入框" className="relative m-3 shrink-0 rounded-lg border border-border bg-card p-3 focus-within:border-ring" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setCommandOpen(false); }} onSubmit={event => { event.preventDefault(); if (canReviewDevelopment(text, references)) setReview(createDevelopmentBrief(text, references, uses)); }}>
      {commandOpen && <div ref={menu} id={menuId} role="listbox" aria-label="命令与技能" className="absolute inset-x-0 bottom-full z-30 mb-2 max-h-[min(420px,45dvh)] overflow-y-auto rounded-lg border border-border bg-popover py-1 text-popover-foreground shadow-lg">
        {filteredCommands.map((command, index) => <div key={command.name}>
          {(index === 0 || filteredCommands[index - 1]?.group !== command.group) && <p className="px-3 py-2 text-xs font-medium text-muted-foreground">{command.group}</p>}
          <Button type="button" role="option" id={`${menuId}-${index}`} aria-selected={activeCommand === index} variant="ghost" className={`h-auto w-full items-start justify-start gap-2 rounded-none border-l-2 px-3 py-3 text-left ${activeCommand === index ? "border-primary bg-accent text-accent-foreground" : "border-transparent"}`} onMouseDown={event => event.preventDefault()} onMouseEnter={() => setActiveCommand(index)} onClick={() => pickCommand(command.name)}>
            {command.group === "命令" ? <Zap className="mt-0.5 size-4 shrink-0 text-primary" /> : <Clipboard className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
            <span className="min-w-0 flex-1"><span className="block break-words text-sm font-medium"><span className="text-primary">/</span>{command.name.slice(1)}{command.label && <>[<span className="text-primary">{command.label}</span>]</>}</span><span className="mt-1 block truncate text-xs font-normal text-muted-foreground" title={command.description}>{command.description}</span></span>
          </Button>
        </div>)}
        {!filteredCommands.length && <p className="px-3 py-5 text-sm text-muted-foreground">没有匹配的命令或技能</p>}
      </div>}
      {references.length > 0 && <div aria-label="开发资产引用" className="mb-3 max-h-44 space-y-2 overflow-y-auto">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground"><span>应用资产 · {references.length}</span><Button type="button" variant="ghost" size="sm" className="h-5 px-1 text-[11px]" onClick={onCanvas}><AtSign className="size-3" />添加</Button></div>
        {references.map(item => <div key={item.id} className="flex min-w-0 items-center gap-2 rounded-md bg-secondary/60 p-1.5">
          {item.url ? <img src={item.url} alt="" className="size-8 shrink-0 rounded object-contain" /> : <FileText className="size-6 shrink-0 text-muted-foreground" />}
          <span className="min-w-0 flex-1 truncate text-xs" title={item.name}>{item.name}</span>
          <Select value={uses[item.id] ?? "待指定"} onValueChange={value => { const use = assetUses.find(option => option === value); if (use) setUses(current => ({ ...current, [item.id]: use })); }}><SelectTrigger aria-label={`资产用途：${item.name}`} className="h-7 w-28 shrink-0 px-2 text-[11px]"><SelectValue /></SelectTrigger><SelectContent>{assetUses.map(use => <SelectItem key={use} value={use}>{use}</SelectItem>)}</SelectContent></Select>
          <Button type="button" variant="ghost" size="icon" className="size-6 shrink-0" aria-label={`移除画布引用：${item.name}`} onClick={() => onRemoveReference(item.id)}><X className="size-3" /></Button>
        </div>)}
      </div>}
      <Textarea ref={input} aria-label="游戏开发需求" aria-controls={commandOpen ? menuId : undefined} aria-activedescendant={commandOpen && filteredCommands.length ? `${menuId}-${activeCommand}` : undefined} rows={3} value={text} onChange={event => { setText(event.target.value); detectCommand(event.target.value, event.target.selectionStart); }} onClick={event => detectCommand(event.currentTarget.value, event.currentTarget.selectionStart)} onKeyDown={event => {
        if (!commandOpen || event.nativeEvent.isComposing) return;
        if (event.key === "Escape") { event.preventDefault(); setCommandOpen(false); }
        else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && filteredCommands.length) { event.preventDefault(); setActiveCommand(current => (current + (event.key === "ArrowDown" ? 1 : -1) + filteredCommands.length) % filteredCommands.length); }
        else if (event.key === "Enter" || event.key === "Tab") { const command = filteredCommands[activeCommand]; if (command) { event.preventDefault(); pickCommand(command.name); } }
      }} placeholder="描述玩法、操作，以及这些资产如何用到游戏中…" className="min-h-24 resize-none border-0 bg-transparent p-0 text-sm shadow-none focus-visible:ring-0" />
      {(files.length > 0 || libraryAssets.length > 0) && <div className="mb-2 flex flex-wrap gap-1.5" aria-label="开发需求附件">
        {files.map((file, index) => <div key={`${file.name}-${index}`} className="flex max-w-full min-w-0 items-center gap-1 rounded-md bg-secondary pl-2 text-xs"><span className="min-w-0 truncate">{file.name}</span><Button type="button" variant="ghost" size="icon" className="size-6 shrink-0" aria-label={`移除 ${file.name}`} onClick={() => setFiles(list => list.filter((_, i) => i !== index))}><X /></Button></div>)}
        {libraryAssets.map(asset => <div key={asset.id} className="flex max-w-full min-w-0 items-center gap-1 rounded-md bg-secondary pl-1 text-xs"><img src={asset.url} alt="" className="size-5 shrink-0 rounded object-cover" /><span className="min-w-0 truncate">{asset.name}</span><Button type="button" variant="ghost" size="icon" className="size-6 shrink-0" aria-label={`移除 ${asset.name}`} onClick={() => setLibraryAssets(list => list.filter(item => item.id !== asset.id))}><X /></Button></div>)}
      </div>}
      <div className="mt-2 flex items-center gap-1">
        <ComposerAddMenu compact side="top" onFiles={selected => setFiles(list => [...list, ...selected])} onLibrary={selected => setLibraryAssets(list => [...list, ...selected.filter(asset => !list.some(item => item.id === asset.id))])} />
        <Button type="button" variant="ghost" size="icon" className="size-8" title="引用画布资产" aria-label="引用画布资产" onClick={onCanvas}><AtSign className="size-4" /></Button>
        <Button type="button" variant="ghost" size="icon" className="size-8" title="命令与技能" aria-label="命令与技能" aria-expanded={commandOpen} onClick={() => { const cursor = input.current?.selectionStart ?? text.length; detectCommand(text, cursor); setCommandOpen(!commandOpen); input.current?.focus(); }}><Slash className="size-4" /></Button>
        <span className="flex-1" />
        <Button type="submit" size="sm" className="gap-1.5 text-xs" disabled={!canReviewDevelopment(text, references)}><ArrowUp className="size-3.5" />检查开发需求</Button>
      </div>
      <p className="mt-2 border-t border-border pt-2 text-[11px] leading-5 text-muted-foreground">仅确认需求草稿 · 开发服务未接入，不会更新试玩</p>
    </form>
    <Dialog open={!!review} onOpenChange={open => { if (!open) setReview(null); }}>
      <DialogContent className="flex max-h-[85dvh] w-[calc(100%-24px)] max-w-xl flex-col overflow-hidden">
        <DialogHeader className="text-left"><DialogTitle>检查开发需求</DialogTitle><DialogDescription>确认美术资产与应用要求 · 需求草稿，不执行开发</DialogDescription></DialogHeader>
        {review && <div className="min-h-0 space-y-5 overflow-y-auto"><section><h3 className="mb-2 text-xs text-muted-foreground">玩法与应用要求</h3><p className="whitespace-pre-wrap break-words text-sm leading-6">{review.text}</p></section><section><h3 className="mb-2 text-xs text-muted-foreground">引用资产 · {review.assets.length}</h3><div className="divide-y divide-border">{review.assets.map(item => <div key={item.id} className="flex items-center gap-3 py-2">{item.url ? <img src={item.url} alt="" className="size-12 shrink-0 rounded object-contain" /> : <FileText className="size-8 shrink-0 text-muted-foreground" />}<span className="min-w-0 flex-1 break-words text-sm">{item.name}</span><span className="shrink-0 text-xs text-muted-foreground">{item.use}</span></div>)}</div>{review.assets.some(item => item.use === "待指定") && <p className="mt-2 text-xs text-muted-foreground">部分资产尚未指定用途，可返回补充后再确认。</p>}</section></div>}
        <DialogFooter className="gap-2"><Button variant="outline" onClick={() => setReview(null)}>返回修改</Button><Button onClick={confirm}><Check className="size-4" />确认需求草稿</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={!!editing} onOpenChange={open => { if (!open) setEditing(null); }}><DialogContent className="w-[calc(100%-24px)]"><DialogHeader className="text-left"><DialogTitle>恢复这条需求草稿？</DialogTitle><DialogDescription>将替换当前游戏开发输入中的文字、引用与用途；原草稿记录保留。</DialogDescription></DialogHeader><DialogFooter className="gap-2"><Button variant="outline" onClick={() => setEditing(null)}>取消</Button><Button onClick={() => { if (!editing) return; setText(editing.text); onReplaceReferences(editing.assets.map(({ use: _use, ...reference }) => reference)); setUses(Object.fromEntries(editing.assets.map(item => [item.id, item.use]))); setEditing(null); input.current?.focus(); }}>恢复到输入框</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}
