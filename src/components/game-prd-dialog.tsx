import { useMemo, useRef, useState } from "react";
import { Download, FileText } from "lucide-react";
import { marked } from "marked";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { gamePrdMarkdown, gamePrdSections, gamePrdVersion } from "@/lib/game-workspace-prd";

export function GamePrdDialog() {
  const [active, setActive] = useState("scope");
  const body = useRef<HTMLDivElement>(null);
  const sections = useMemo(() => gamePrdSections.map(section => ({ ...section, html: marked.parse(section.body, { async: false }) })), []);
  const download = () => {
    const url = URL.createObjectURL(new Blob([gamePrdMarkdown], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `ArTrail_game_PRD_${gamePrdVersion}.md`; link.click(); URL.revokeObjectURL(url);
  };
  return <Dialog>
    <DialogTrigger asChild><Button variant="outline" size="sm" className="gap-1.5 px-2 text-xs" aria-label="产品文档"><FileText className="size-3.5" /><span className="hidden sm:inline">产品文档</span></Button></DialogTrigger>
    <DialogContent className="flex h-[90dvh] w-[calc(100%-24px)] max-w-[1060px] flex-col gap-0 overflow-hidden p-0">
      <DialogHeader className="shrink-0 border-b border-border px-5 py-4 pr-12 text-left">
        <DialogTitle className="flex flex-wrap items-center gap-2 text-base"><FileText className="size-4 text-primary" />游戏工作区 · 产品文档<span className="text-xs font-normal text-muted-foreground">{gamePrdVersion}</span></DialogTitle>
        <DialogDescription className="text-xs">双助手协作 / 资产交接 / 技术契约 / 量化验收</DialogDescription>
      </DialogHeader>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <nav aria-label="产品文档目录" className="flex shrink-0 gap-1 overflow-x-auto border-b border-border bg-muted/30 p-2 md:w-56 md:flex-col md:overflow-y-auto md:border-b-0 md:border-r md:p-3">
          {sections.map(section => <Button key={section.id} variant={active === section.id ? "secondary" : "ghost"} size="sm" className="shrink-0 justify-start px-2 text-xs" onClick={() => { setActive(section.id); body.current?.querySelector(`[data-section="${section.id}"]`)?.scrollIntoView({ block: "start" }); }}>{section.title}</Button>)}
        </nav>
        <div ref={body} className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8">
          {sections.map(section => <section key={section.id} data-section={section.id} className="mb-10 scroll-mt-6"><h2 className="mb-4 text-lg font-semibold">{section.title}</h2><article className="prd-doc min-w-0 overflow-x-auto" dangerouslySetInnerHTML={{ __html: section.html }} /></section>)}
        </div>
      </div>
      <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-border px-5 py-3"><span className="text-xs text-muted-foreground">交互交付 · 开发执行待接入</span><Button variant="outline" size="sm" onClick={download}><Download className="size-4" />下载 Markdown</Button></footer>
    </DialogContent>
  </Dialog>;
}