import { useRef, useState } from "react";
import { ArrowUp, AtSign, Check, ChevronRight, Code2, FileText, Layers, Pencil, Slash, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ComposerAddMenu } from "@/components/composer-add-menu";
import type { LibraryAsset } from "@/lib/asset-library";
import type { CanvasReference } from "@/lib/canvas-references";
import { assetUses, canReviewDevelopment, createDevelopmentBrief, type AssetUse, type DevelopmentBrief } from "@/lib/game-agent-handoff";

const commands = [
  { name: "玩法与规则", text: "游戏的核心玩法、胜负条件与关卡目标：" },
  { name: "操作与反馈", text: "玩家操作方式、碰撞反馈与失败重试：" },
  { name: "资产应用", text: "请按指定用途使用引用资产，保持原有美术风格。应用要求：" },
  { name: "页面与界面", text: "开始页、游戏内界面和结算页的布局与切换：" },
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
  const input = useRef<HTMLTextAreaElement>(null);
  const historyEnd = useRef<HTMLDivElement>(null);
  const pickCommand = (value: string) => { setText(current => current ? `${current}\n${value}` : value); setCommandOpen(false); input.current?.focus(); };
  const confirm = () => {
    if (!review) return;
    setBriefs(current => [...current, review]); setReview(null); setText("");
    requestAnimationFrame(() => historyEnd.current?.scrollIntoView({ block: "nearest" }));
  };
  return <div className="flex min-h-0 flex-1 flex-col">
    <div className="shrink-0 border-b border-border px-4 py-3">
      <p className="flex items-center gap-2 text-xs text-muted-foreground"><Code2 className="size-4 text-primary" />美术资产应用 · 玩法与页面开发</p>
      <ol aria-label="开发需求步骤" className="mt-3 flex items-center justify-between text-xs">
        {[{ name: "资产", done: references.length > 0 }, { name: "需求", done: !!text.trim() }, { name: "确认", done: briefs.length > 0 }].map((step, index) => <li key={step.name} className="flex items-center gap-1.5"><span className={`grid size-5 place-items-center rounded-full ${step.done ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>{step.done ? <Check className="size-3" /> : index + 1}</span><span className={step.done ? "text-foreground" : "text-muted-foreground"}>{step.name}</span>{index < 2 && <ChevronRight className="ml-1 size-3 text-muted-foreground" />}</li>)}
      </ol>
    </div>
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-5">
      {!briefs.length && <section className="py-3">
        <div className="mb-4 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary"><Layers className="size-5" /></div>
        <h2 className="text-lg font-semibold">让美术资产进入游戏</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{references.length ? `已引用 ${references.length} 个资产，补充用途与玩法需求。` : "还没有引用资产。先选择游戏角色、场景或界面素材。"}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2"><Button variant="outline" size="sm" onClick={onCanvas}><AtSign className="size-4" />选择画布资产</Button><Button variant="ghost" size="sm" onClick={onArt}>返回游戏美术<ChevronRight className="size-3" /></Button></div>
        <div className="mt-6 border-t border-border pt-4"><p className="mb-2 text-[11px] text-muted-foreground">开发需求</p><div className="grid grid-cols-2 gap-1">{commands.map(command => <Button key={command.name} variant="ghost" size="sm" className="justify-start px-2 text-xs" onClick={() => pickCommand(command.text)}><Code2 className="size-3.5 text-muted-foreground" />{command.name}</Button>)}</div></div>
      </section>}
      {briefs.map((brief, index) => <section key={brief.id} className="border-l-2 border-primary/40 pl-3">
        <div className="flex items-center gap-2 text-xs"><FileText className="size-3.5 text-primary" /><h3 className="font-medium">需求草稿 {index + 1}</h3><span className="ml-auto text-[11px] text-muted-foreground">未执行</span></div>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">{brief.text}</p>
        <div className="mt-3 space-y-1">{brief.assets.map(item => <div key={item.id} className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">{item.url ? <img src={item.url} alt="" className="size-6 rounded object-contain" /> : <FileText className="size-4 shrink-0" />}<span className="min-w-0 flex-1 truncate">{item.name}</span><span className="shrink-0">{item.use}</span></div>)}</div>
        <Button variant="ghost" size="sm" className="mt-2 h-7 px-0 text-xs text-muted-foreground" onClick={() => setEditing(brief)}><Pencil className="size-3.5" />再次编辑</Button>
      </section>)}
      <div ref={historyEnd} />
    </div>
    <form aria-label="游戏开发需求输入框" className="m-3 shrink-0 rounded-lg border border-border bg-card p-3 focus-within:border-ring" onSubmit={event => { event.preventDefault(); if (canReviewDevelopment(text, references)) setReview(createDevelopmentBrief(text, references, uses)); }}>
      {references.length > 0 && <div aria-label="开发资产引用" className="mb-3 max-h-44 space-y-2 overflow-y-auto">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground"><span>应用资产 · {references.length}</span><Button type="button" variant="ghost" size="sm" className="h-5 px-1 text-[11px]" onClick={onCanvas}><AtSign className="size-3" />添加</Button></div>
        {references.map(item => <div key={item.id} className="flex min-w-0 items-center gap-2 rounded-md bg-secondary/60 p-1.5">
          {item.url ? <img src={item.url} alt="" className="size-8 shrink-0 rounded object-contain" /> : <FileText className="size-6 shrink-0 text-muted-foreground" />}
          <span className="min-w-0 flex-1 truncate text-xs" title={item.name}>{item.name}</span>
          <Select value={uses[item.id] ?? "待指定"} onValueChange={value => { const use = assetUses.find(option => option === value); if (use) setUses(current => ({ ...current, [item.id]: use })); }}><SelectTrigger aria-label={`资产用途：${item.name}`} className="h-7 w-28 shrink-0 px-2 text-[11px]"><SelectValue /></SelectTrigger><SelectContent>{assetUses.map(use => <SelectItem key={use} value={use}>{use}</SelectItem>)}</SelectContent></Select>
          <Button type="button" variant="ghost" size="icon" className="size-6 shrink-0" aria-label={`移除画布引用：${item.name}`} onClick={() => onRemoveReference(item.id)}><X className="size-3" /></Button>
        </div>)}
      </div>}
      <Textarea ref={input} aria-label="游戏开发需求" rows={3} value={text} onChange={event => setText(event.target.value)} placeholder="描述玩法、操作，以及这些资产如何用到游戏中…" className="min-h-24 resize-none border-0 bg-transparent p-0 text-sm shadow-none focus-visible:ring-0" />
      {(files.length > 0 || libraryAssets.length > 0) && <div className="mb-2 flex flex-wrap gap-1.5" aria-label="开发需求附件">
        {files.map((file, index) => <div key={`${file.name}-${index}`} className="flex max-w-full min-w-0 items-center gap-1 rounded-md bg-secondary pl-2 text-xs"><span className="min-w-0 truncate">{file.name}</span><Button type="button" variant="ghost" size="icon" className="size-6 shrink-0" aria-label={`移除 ${file.name}`} onClick={() => setFiles(list => list.filter((_, i) => i !== index))}><X /></Button></div>)}
        {libraryAssets.map(asset => <div key={asset.id} className="flex max-w-full min-w-0 items-center gap-1 rounded-md bg-secondary pl-1 text-xs"><img src={asset.url} alt="" className="size-5 shrink-0 rounded object-cover" /><span className="min-w-0 truncate">{asset.name}</span><Button type="button" variant="ghost" size="icon" className="size-6 shrink-0" aria-label={`移除 ${asset.name}`} onClick={() => setLibraryAssets(list => list.filter(item => item.id !== asset.id))}><X /></Button></div>)}
      </div>}
      <div className="mt-2 flex items-center gap-1">
        <ComposerAddMenu compact side="top" onFiles={selected => setFiles(list => [...list, ...selected])} onLibrary={selected => setLibraryAssets(list => [...list, ...selected.filter(asset => !list.some(item => item.id === asset.id))])} />
        <Button type="button" variant="ghost" size="icon" className="size-8" title="引用画布资产" aria-label="引用画布资产" onClick={onCanvas}><AtSign className="size-4" /></Button>
        <Popover open={commandOpen} onOpenChange={setCommandOpen}><PopoverTrigger asChild><Button type="button" variant="ghost" size="icon" className="size-8" title="开发需求快捷项" aria-label="开发需求快捷项"><Slash className="size-4" /></Button></PopoverTrigger><PopoverContent side="top" align="start" className="w-64 p-1">{commands.map(command => <Button key={command.name} type="button" variant="ghost" className="h-auto w-full justify-start px-3 py-2 text-left text-xs" onClick={() => pickCommand(command.text)}>{command.name}</Button>)}</PopoverContent></Popover>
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
