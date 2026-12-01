import { createContext, useContext, useState, type FormEvent, type SyntheticEvent } from "react";
import { Check, Plus, Tag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CANVAS_TAG_NAME_MAX, canvasTagColors, knownTagIds, type CanvasTag, type CanvasTagColor } from "@/lib/canvas-tags";
import { cn } from "@/lib/utils";

export const tagDotClass: Record<CanvasTagColor, string> = { orange: "bg-tag-orange", amber: "bg-tag-amber", red: "bg-tag-red", green: "bg-tag-green", violet: "bg-tag-violet", sky: "bg-tag-sky", pink: "bg-tag-pink", neutral: "bg-tag-neutral" };
const colorNames: Record<CanvasTagColor, string> = { orange: "橙色", amber: "黄色", red: "红色", green: "绿色", violet: "紫色", sky: "蓝色", pink: "粉色", neutral: "白色" };

export type CanvasTagApi = {
  tags: CanvasTag[];
  toggle: (nodeId: string, tagId: string) => void;
  create: (nodeId: string, name: string, color: CanvasTagColor) => string | null;
  remove: (tagId: string) => void;
  onMenuOpenChange: (open: boolean) => void;
};
export const CanvasTagContext = createContext<CanvasTagApi | null>(null);

export function TagDot({ color, className }: { color: CanvasTagColor; className?: string }) {
  return <span aria-hidden className={cn("inline-block size-2 shrink-0 rounded-full", tagDotClass[color], className)} />;
}

/** First category name plus a count, so node headers stay one line at any zoom. */
export function CanvasTagSummary({ nodeTags, dotsOnly = false }: { nodeTags: string[] | undefined; dotsOnly?: boolean }) {
  const api = useContext(CanvasTagContext);
  if (!api) return null;
  const active = knownTagIds(nodeTags, api.tags).map(id => api.tags.find(tag => tag.id === id)).filter((tag): tag is CanvasTag => !!tag);
  const first = active[0];
  if (!first) return null;
  const label = active.map(tag => tag.name).join("、");
  if (dotsOnly) return <span className="flex shrink-0 items-center gap-1" title={label} aria-label={`分类：${label}`}>{active.slice(0, 3).map(tag => <TagDot key={tag.id} color={tag.color} />)}{active.length > 3 && <span className="text-[10px] text-muted-foreground">+{active.length - 3}</span>}</span>;
  return <span className="flex min-w-0 shrink items-center gap-1.5 text-xs text-muted-foreground" title={label} aria-label={`分类：${label}`}><TagDot color={first.color} /><span className="truncate">{first.name}</span>{active.length > 1 && <span className="shrink-0">+{active.length - 1}</span>}</span>;
}

const stop = (event: SyntheticEvent) => event.stopPropagation();

export function CanvasTagMenu({ nodeId, nodeName, nodeTags, className }: { nodeId: string; nodeName: string; nodeTags: string[] | undefined; className?: string }) {
  const api = useContext(CanvasTagContext);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState<CanvasTagColor>("violet");
  const [error, setError] = useState("");
  if (!api) return null;
  const active = knownTagIds(nodeTags, api.tags);
  const resetForm = () => { setAdding(false); setName(""); setError(""); };
  const change = (value: boolean) => { setOpen(value); api.onMenuOpenChange(value); if (!value) resetForm(); };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const failure = api.create(nodeId, name, color);
    if (failure) { setError(failure); return; }
    resetForm();
  };
  return <Popover open={open} onOpenChange={change}>
    <PopoverTrigger asChild>
      <Button variant="ghost" size="icon" aria-label={`设置分类：${nodeName}`} title="设置分类" className={cn("nodrag nopan size-7 shrink-0 text-muted-foreground", active.length > 0 && "text-foreground", className)} onClick={stop} onPointerDown={stop} onDoubleClick={stop}><Tag className="size-4" /></Button>
    </PopoverTrigger>
    {/* Content is portalled, but React events still bubble to the canvas node; stop them so editing tags never references or drags the asset. */}
    <PopoverContent align="end" collisionPadding={12} className="w-64 p-1.5" onClick={stop} onPointerDown={stop} onDoubleClick={stop} onKeyDown={stop}>
      <div role="group" aria-label={`${nodeName}的分类`} className="max-h-72 overflow-y-auto">
        {api.tags.map(tag => {
          const checked = active.includes(tag.id);
          return <div key={tag.id} className="flex items-center gap-0.5">
            <Button type="button" variant="ghost" role="checkbox" aria-checked={checked} className="h-11 min-w-0 flex-1 justify-start gap-3 px-2 font-normal" onClick={() => api.toggle(nodeId, tag.id)}>
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary"><TagDot color={tag.color} className="size-3.5" /></span>
              <span className="min-w-0 flex-1 truncate text-left">{tag.name}</span>
              <span aria-hidden className={cn("flex size-5 shrink-0 items-center justify-center rounded border", checked ? "border-foreground bg-foreground text-background" : "border-border")}>{checked && <Check className="size-3.5" />}</span>
            </Button>
            {tag.custom && <Button type="button" variant="ghost" size="icon" aria-label={`删除标签：${tag.name}`} title="删除标签" className="size-7 shrink-0 text-muted-foreground" onClick={() => api.remove(tag.id)}><X className="size-3.5" /></Button>}
          </div>;
        })}
      </div>
      <div className="mt-1 border-t border-border pt-1.5">
        {adding ? <form onSubmit={submit} className="space-y-2.5 p-1.5">
          <Input autoFocus aria-label="新标签名称" placeholder="标签名称，如：敌人" value={name} maxLength={CANVAS_TAG_NAME_MAX} onChange={event => { setName(event.target.value); setError(""); }} className="h-9" />
          <div role="radiogroup" aria-label="标签颜色" className="flex flex-wrap gap-1.5">
            {canvasTagColors.map(option => <Button key={option} type="button" variant="ghost" size="icon" role="radio" aria-checked={color === option} aria-label={colorNames[option]} title={colorNames[option]} className={cn("size-7 rounded-full", color === option && "bg-accent ring-2 ring-ring")} onClick={() => setColor(option)}><TagDot color={option} className="size-3.5" /></Button>)}
          </div>
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
          <div className="flex justify-end gap-1.5"><Button type="button" size="sm" variant="ghost" onClick={resetForm}>取消</Button><Button type="submit" size="sm" disabled={!name.trim()}>添加</Button></div>
        </form> : <Button type="button" variant="ghost" className="h-10 w-full justify-start gap-2 px-2 font-normal" onClick={() => setAdding(true)}><Plus className="size-4" />新增标签</Button>}
      </div>
    </PopoverContent>
  </Popover>;
}
