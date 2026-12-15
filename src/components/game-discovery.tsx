import { useState } from "react";
import { BarChart3, Boxes, FileText, Gamepad2, Grid3X3, Search, Sparkles, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { assetPresets } from "@/lib/asset-presets";
import type { ExploreGame } from "@/components/explore-games";

const sections = [
  { name: "排行榜", icon: BarChart3 }, { name: "模板", icon: Grid3X3 },
  { name: "资讯", icon: FileText }, { name: "免费资产", icon: Boxes },
];
const genres = ["全部", "动作", "街机", "策略", "模拟", "体育", "休闲"];
const rankTabs = ["区域玩法热度榜", "蓝海机会", "微信小游戏变现", "新游榜", "全球 H5 精选试玩", "市场风向"];
const templateImages = import.meta.glob("@/assets/build-templates-*.jpg", { eager: true, import: "default" }) as Record<string, string>;

export function GameDiscovery({ games, onSelect, onTemplate }: { games: ExploreGame[]; onSelect: (game: ExploreGame) => void; onTemplate?: (id: string) => void }) {
  const [section, setSection] = useState("模板");
  const [genre, setGenre] = useState("全部");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("default");
  const [rankTab, setRankTab] = useState(rankTabs[0]);
  const [region, setRegion] = useState("中国");
  const [assetCategory, setAssetCategory] = useState("全部");
  const filtered = games.filter(game => (genre === "全部" || game.tag === genre) && game.name.toLowerCase().includes(query.trim().toLowerCase()));
  const visible = sort === "name" ? [...filtered].sort((a, b) => a.name.localeCompare(b.name, "zh-CN")) : filtered;
  const resources = assetPresets.filter(preset => assetCategory === "全部" || preset.name === assetCategory);
  const chip = (active: boolean) => cn("shrink-0 rounded-lg border px-3 py-1.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-ring", active ? "border-foreground bg-foreground font-medium text-background" : "border-border text-muted-foreground hover:bg-secondary hover:text-foreground");
  return <div className="game-discovery rounded-2xl border border-border/60 px-4 pb-6 pt-2 sm:px-6">
    <div className="flex min-w-0 items-center justify-between gap-3 border-b border-border/50 py-3">
      <div role="tablist" aria-label="探索游戏栏目" className="flex min-w-0 gap-4 overflow-x-auto sm:gap-7">
        {sections.map(({ name, icon: Icon }) => <button key={name} role="tab" aria-selected={section === name} onClick={() => setSection(name)} className={cn("flex shrink-0 items-center gap-2 py-1 text-sm font-semibold transition-colors", section === name ? "text-project-mint" : "text-muted-foreground hover:text-foreground")}><Icon className="size-3.5" />{name}</button>)}
      </div>
      <button onClick={() => { const game = games[Math.floor(Math.random() * games.length)]; if (game) onSelect(game); }} className="hidden shrink-0 items-center gap-1.5 text-xs font-medium text-project-mint sm:flex"><Gamepad2 className="size-3.5" />随机预览</button>
    </div>
    <div role="tabpanel" aria-label={section} className="pt-5">
      {section === "模板" && <>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div aria-label="游戏分类" className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto pb-1">{genres.map(item => <button key={item} aria-pressed={genre === item} className={chip(genre === item)} onClick={() => setGenre(item)}>{item}{item === "全部" && <span className="ml-1 opacity-60">{games.length}</span>}</button>)}</div>
          <div className="flex w-full gap-2 sm:w-auto"><label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-border bg-card px-2.5 sm:w-36"><Search className="size-3.5 shrink-0 text-muted-foreground" /><input aria-label="搜索游戏模板" placeholder="搜索" value={query} onChange={e => setQuery(e.target.value)} className="h-8 w-full min-w-0 bg-transparent text-xs outline-none" /></label><select aria-label="模板排序" value={sort} onChange={e => setSort(e.target.value)} className="h-8 rounded-lg border border-border bg-card px-2 text-xs"><option value="default">默认排序</option><option value="name">名称排序</option></select></div>
        </div>
        <div className="columns-2 gap-3 md:columns-3 xl:columns-5">
          {visible.map(game => {
            const index = games.indexOf(game);
            return <button key={game.name} aria-label={`查看 ${game.name} 详情`} onClick={() => onSelect(game)} className="group relative mb-3 block w-full break-inside-avoid overflow-hidden rounded-lg bg-card text-left ring-1 ring-border/40 focus-visible:ring-2 focus-visible:ring-ring">
              <img src={game.image} alt={game.name} width={640} height={index % 4 === 1 ? 840 : 360} loading="lazy" className={cn("w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.03]", index % 4 === 1 ? "aspect-[3/4]" : index % 5 === 2 ? "aspect-square" : "aspect-video")} />
              <div className="game-discovery-caption absolute inset-x-0 bottom-0 flex items-center gap-2 px-2.5 pb-2.5 pt-9"><img src={game.image} alt="" width={24} height={24} loading="lazy" className="size-5 shrink-0 rounded-md object-cover" /><span className="min-w-0 truncate text-xs font-medium">{game.name}</span></div>
              <span className="absolute left-2 top-2 rounded-md bg-background/80 px-1.5 py-0.5 text-[10px] text-foreground">{game.tag}</span>
            </button>;
          })}
        </div>
        {visible.length === 0 && <p className="py-16 text-center text-sm text-muted-foreground">没有匹配的游戏模板，请更换分类或关键词。</p>}
      </>}
      {section === "排行榜" && <>
        <div className="mb-4 flex flex-wrap items-center gap-2"><div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto pb-1">{rankTabs.map(item => <button key={item} onClick={() => setRankTab(item)} className={chip(rankTab === item)} aria-pressed={rankTab === item}>{item}</button>)}</div><select aria-label="排行榜区域" value={region} onChange={e => setRegion(e.target.value)} className="h-8 rounded-lg border border-border bg-card px-3 text-xs">{["全球", "中国", "美国", "日韩", "全球 H5"].map(item => <option key={item}>{item}</option>)}</select></div>
        <p className="mb-4 text-[11px] text-muted-foreground">{region} · {rankTab} · 布局示例，以下为现有案例顺序，非实时热度或收益排名。</p>
        <div className="grid items-start gap-3 md:grid-cols-3">{["区域玩法热度榜", "蓝海机会", "微信小游戏变现"].map((title, column) => <section key={title} className="rounded-xl bg-card p-4"><h3 className="mb-5 flex items-center gap-2 text-sm font-semibold">{column === 1 ? <Zap className="size-4 text-project-mint" /> : <Gamepad2 className="size-4 text-project-mint" />}{title}</h3><div className="space-y-5">{games.slice(column * 4, column * 4 + 4).map((game, index) => <button key={game.name} onClick={() => onSelect(game)} aria-label={`排行榜预览 ${game.name}`} className="flex w-full items-center gap-3 text-left"><span className={cn("w-5 shrink-0 text-xl font-bold tabular-nums", index === 0 ? "text-project-mint" : "text-muted-foreground")}>{index + 1}</span><img src={game.image} alt="" width={56} height={56} loading="lazy" className="size-12 shrink-0 rounded-xl object-cover" /><span className="min-w-0"><span className="block truncate text-xs font-semibold">{game.name}</span><span className="mt-1 inline-block rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">{game.tag}</span></span></button>)}</div></section>)}</div>
      </>}
      {section === "资讯" && <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
        <div><div className="mb-4 flex gap-2"><span className={chip(true)}>推荐</span><span className={chip(false)}>平台与引擎</span><span className={chip(false)}>创作动态</span></div><div className="flex min-h-72 flex-col items-center justify-center rounded-xl bg-card px-6 text-center"><FileText className="mb-4 size-8 text-muted-foreground/60" /><h3 className="text-sm font-medium">资讯内容准备中</h3><p className="mt-2 max-w-sm text-xs leading-6 text-muted-foreground">暂未接入资讯来源，上线后将在这里展示游戏行业与创作动态。</p></div></div>
        <aside className="space-y-3"><div className="rounded-xl bg-card p-4"><h3 className="text-sm font-semibold">热帖榜 <span className="ml-2 text-xs font-normal text-muted-foreground">话题榜</span></h3><div className="mt-4 flex gap-2 text-xs text-muted-foreground"><span>近 7 天</span><span className="rounded bg-secondary px-2">近 30 天</span></div><p className="py-8 text-center text-xs text-muted-foreground">暂无热度数据</p></div><div className="rounded-xl bg-card p-4"><h3 className="mb-3 text-sm font-semibold">创作话题</h3>{["游戏玩法设计", "游戏美术资产", "互动影游"].map(item => <p key={item} className="flex items-center gap-2 py-2 text-xs text-muted-foreground"><Sparkles className="size-3.5" />{item}</p>)}</div></aside>
      </div>}
      {section === "免费资产" && <>
        <div className="mb-4 flex items-center justify-between gap-3"><div className="flex min-w-0 gap-1.5 overflow-x-auto pb-1">{["全部", ...assetPresets.map(preset => preset.name)].map(item => <button key={item} className={chip(assetCategory === item)} aria-pressed={assetCategory === item} onClick={() => setAssetCategory(item)}>{item}</button>)}</div><span className="shrink-0 text-[11px] text-muted-foreground">{resources.length} 个模板</span></div>
        <p className="mb-4 text-[11px] text-muted-foreground">现有美术参考模板；非已授权的免费 3D 模型，暂无模型下载。</p>
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 xl:grid-cols-5">{resources.map(preset => { const index = assetPresets.indexOf(preset) + 1; const image = Object.entries(templateImages).find(([path]) => path.endsWith(`/build-templates-${index}.jpg`))?.[1] ?? ""; return <button key={preset.id} onClick={() => onTemplate?.(preset.id)} aria-label={`查看${preset.name}参考模板`} className="group min-w-0 text-left"><img src={image} alt={preset.name} width={400} height={400} loading="lazy" className="aspect-square w-full rounded-lg object-cover ring-1 ring-border/50" /><h3 className="mt-2 truncate text-xs font-medium">{preset.name}</h3><p className="mt-1 text-[11px] text-muted-foreground">{preset.desc}</p></button>; })}</div>
      </>}
    </div>
  </div>;
}