import { useRef, useState, type FormEvent } from "react";
import { ArrowUp, BarChart3, Boxes, ChevronDown, Eye, FileText, Flame, Gamepad2, Grid3X3, Heart, MessageSquare, Play, Search, Shuffle, Sparkles, Trophy, Users, Wand2, Zap } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { communities, compactCount, freeProps, hotTopics, newsPosts, propCategories, rankBoards, rankRegions, rankSignals, templateGenres, type FreeProp, type NewsPost } from "@/lib/game-discovery-data";
import { NewsArticleDetail } from "@/components/news-article-detail";
import type { ExploreGame } from "@/components/explore-games";

const sections = [
  { name: "排行榜", icon: BarChart3 }, { name: "模板", icon: Grid3X3 },
  { name: "资讯", icon: FileText }, { name: "免费资产", icon: Boxes },
] as const;
type Section = (typeof sections)[number]["name"];
const boardIcons = [Flame, Zap, Gamepad2, Sparkles, Trophy, BarChart3];
const coverShapes = ["aspect-[4/3]", "aspect-[3/4]", "aspect-square", "aspect-video", "aspect-[4/5]"];
const chip = (active: boolean) => cn(
  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-ring",
  active ? "border-foreground bg-foreground font-medium text-background" : "border-border bg-card/60 text-muted-foreground hover:bg-secondary hover:text-foreground",
);
const sample = "text-[11px] text-muted-foreground";

export function GameDiscovery({ games, onSelect, onRemix, onRemixGame, onPlay }: { games: ExploreGame[]; onSelect: (game: ExploreGame) => void; onRemix?: (prompt: string) => void; onRemixGame?: (game: ExploreGame) => void; onPlay?: (game: ExploreGame) => void }) {
  const [section, setSection] = useState<Section>("排行榜");
  const [genre, setGenre] = useState("全部");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("default");
  const [board, setBoard] = useState(0);
  const [region, setRegion] = useState<string>(rankRegions[0]);
  const [newsTab, setNewsTab] = useState("推荐");
  const [hotTab, setHotTab] = useState<"热帖榜" | "话题榜">("热帖榜");
  const [hotRange, setHotRange] = useState<"近7天" | "近30天">("近7天");
  const [propCategory, setPropCategory] = useState("全部");
  const [prop, setProp] = useState<FreeProp | null>(null);
  const [idea, setIdea] = useState("");
  const [selectedPost, setSelectedPost] = useState<NewsPost | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const templateFilters = [
    { name: "全部", count: games.length }, { name: "社区" }, { name: "TOP赚钱", count: games.filter(game => game.top).length }, { name: "我的游戏" },
    ...templateGenres.map(name => ({ name })),
  ];
  const keyword = query.trim().toLowerCase();
  const filtered = games.filter(game =>
    (genre === "全部" || (genre === "社区" ? !!game.community : genre === "TOP赚钱" ? !!game.top : genre === "我的游戏" ? false : game.tag === genre))
    && game.name.toLowerCase().includes(keyword));
  const visible = sort === "plays" ? [...filtered].sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0)) : sort === "name" ? [...filtered].sort((a, b) => a.name.localeCompare(b.name, "zh-CN")) : filtered;

  const regionShift = Math.max(0, rankRegions.findIndex(item => item === region)) * 3;
  const boards = [0, 1, 2].map(offset => {
    const index = (board + offset) % rankBoards.length;
    const start = games.length ? (index * 8 + regionShift) % games.length : 0;
    return { index, title: rankBoards[index] ?? "", entries: Array.from({ length: Math.min(8, games.length) }, (_, i) => games[(start + i) % games.length]).filter((game): game is ExploreGame => !!game) };
  });

  const posts = newsPosts.filter(post => newsTab === "推荐" || post.source === newsTab);
  const hotPosts = [...newsPosts].sort((a, b) => hotRange === "近7天" ? b.likes - a.likes : b.views - a.views).slice(0, hotRange === "近7天" ? 4 : 6);
  const props = freeProps.filter(item => propCategory === "全部" || item.category === propCategory);
  const submitIdea = (event: FormEvent) => { event.preventDefault(); const text = idea.trim(); if (!text) return; onRemix?.(text); setIdea(""); };
  const openPost = (nextPost: NewsPost) => {
    setSelectedPost(nextPost);
    panelRef.current?.scrollIntoView?.({ block: "start" });
  };

  return <div className="game-discovery relative rounded-2xl border border-border/60 px-4 pt-2 sm:px-6">
    <div className="flex min-w-0 items-center justify-between gap-3 border-b border-border/50">
      <div role="tablist" aria-label="探索游戏栏目" className="flex min-w-0 gap-5 overflow-x-auto sm:gap-8">
        {sections.map(({ name, icon: Icon }) => <button key={name} type="button" role="tab" aria-selected={section === name} onClick={() => { setSection(name); if (name !== "资讯") setSelectedPost(null); }}
          className={cn("-mb-px flex shrink-0 items-center gap-2 border-b-2 py-3.5 text-sm font-semibold transition-colors", section === name ? "border-project-mint text-project-mint" : "border-transparent text-muted-foreground hover:text-foreground")}>
          <Icon className="size-4" />{name}
        </button>)}
      </div>
      <button type="button" onClick={() => { const game = games[Math.floor(Math.random() * games.length)]; if (game) onSelect(game); }}
        className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-project-mint/40 px-3 text-xs font-medium text-project-mint transition-colors hover:bg-project-mint/10">
        <Shuffle className="size-3.5" /><span className="hidden sm:inline">随机试玩</span><span className="sr-only sm:hidden">随机试玩</span>
      </button>
    </div>

    <div ref={panelRef} role="tabpanel" aria-label={section} className="scroll-mt-4 pb-24 pt-5">
      {section === "排行榜" && <>
        <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <div aria-label="榜单" className="flex min-w-0 gap-2 overflow-x-auto pb-1">
            {rankBoards.map((item, index) => <button key={item} type="button" aria-pressed={board === index} onClick={() => setBoard(index)} className={chip(board === index)}>{item}</button>)}
          </div>
          <label className="relative mb-1 shrink-0">
            <select aria-label="排行榜地区" value={region} onChange={event => setRegion(event.target.value)} className="h-8 appearance-none rounded-full border border-border bg-card pl-3.5 pr-8 text-xs outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
              {rankRegions.map(item => <option key={item}>{item}</option>)}
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          </label>
        </div>
        <div className="grid items-start gap-4 lg:grid-cols-3">
          {boards.map(({ index, title, entries }) => {
            const Icon = boardIcons[index] ?? Flame;
            return <section key={title} aria-label={title} className="rounded-2xl border border-border/60 bg-card/80 p-4 sm:p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h3 className="flex min-w-0 items-center gap-2 text-[15px] font-semibold"><Icon className="size-4 shrink-0 text-project-mint" /><span className="truncate">{title}</span></h3>
                <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">{region}</span>
              </div>
              <ol className="space-y-1">
                {entries.map((game, rank) => <li key={`${title}-${game.name}`} className="flex min-w-0 items-center gap-1 rounded-xl pr-2 transition-colors hover:bg-secondary/70">
                  <button type="button" onClick={() => onSelect(game)} aria-label={`${title}第 ${rank + 1} 名 ${game.name}`} className="grid min-w-0 flex-1 grid-cols-[1.5rem_3rem_minmax(0,1fr)] items-center gap-2 rounded-xl p-2 text-left focus-visible:outline-2 focus-visible:outline-ring sm:grid-cols-[2rem_3.5rem_minmax(0,1fr)]">
                    <span className={cn("text-center text-[26px] font-black italic leading-none tabular-nums", rank === 0 ? "text-project-mint" : rank < 3 ? "text-(--discovery-gold)" : "text-muted-foreground/60")}>{rank + 1}</span>
                    <img src={game.image} alt="" width={112} height={112} loading="lazy" className="size-12 rounded-xl object-cover ring-1 ring-border/50 sm:size-14" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{game.name}</span>
                      <span className="mt-1.5 flex gap-1.5 overflow-hidden">
                        <span className="shrink-0 rounded-md bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground">{game.tag}</span>
                        <span className="shrink-0 rounded-md bg-project-mint/10 px-1.5 py-0.5 text-[10px] text-project-mint">{rankSignals[(index + rank) % rankSignals.length]}</span>
                      </span>
                    </span>
                  </button>
                  <Button type="button" variant="secondary" size="sm" aria-label={`${title}二创 ${game.name}`} onClick={() => onRemixGame?.(game)} disabled={!onRemixGame} className="h-8 shrink-0 rounded-full px-3 text-xs">二创</Button>
                </li>)}
              </ol>
            </section>;
          })}
        </div>
        <p className={cn(sample, "mt-4")}>榜单为版式示例，名次与标签不是实时热度或收益数据。</p>
      </>}

      {section === "模板" && <>
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <div aria-label="游戏分类" className="flex min-w-0 flex-1 basis-full gap-2 overflow-x-auto pb-1 lg:basis-0">
            {templateFilters.map(item => <button key={item.name} type="button" aria-pressed={genre === item.name} className={chip(genre === item.name)} onClick={() => setGenre(item.name)}>
              {item.name === "TOP赚钱" && <Trophy className="size-3" />}{item.name === "社区" && <Users className="size-3" />}
              <span>{item.name}</span>{"count" in item && <span className="opacity-60">{item.count}</span>}
            </button>)}
          </div>
          <div className="flex w-full gap-2 lg:w-auto">
            <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-full border border-border bg-card px-3 lg:w-44">
              <Search className="size-3.5 shrink-0 text-muted-foreground" />
              <input aria-label="搜索游戏模板" placeholder="搜索模板" value={query} onChange={event => setQuery(event.target.value)} className="h-full w-full min-w-0 bg-transparent text-xs outline-hidden" />
            </label>
            <label className="relative shrink-0">
              <select aria-label="模板排序" value={sort} onChange={event => setSort(event.target.value)} className="h-8 appearance-none rounded-full border border-border bg-card pl-3.5 pr-8 text-xs outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
                <option value="default">默认排序</option><option value="plays">试玩最多</option><option value="name">名称排序</option>
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            </label>
          </div>
        </div>
        <div className="columns-2 gap-3 md:columns-3 lg:columns-4 xl:columns-5">
          {visible.map(game => {
            const index = games.indexOf(game);
            return <article key={game.name} className="game-template-card group relative mb-3 w-full break-inside-avoid overflow-hidden rounded-xl bg-card text-left ring-1 ring-border/50 focus-within:ring-2 focus-within:ring-ring">
              <button type="button" aria-label={`查看 ${game.name} 详情`} onClick={() => onSelect(game)} className="block w-full text-left focus-visible:outline-2 focus-visible:outline-ring">
                <img src={game.image} alt={game.name} width={640} height={480} loading="lazy" className={cn("w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.04]", coverShapes[index % coverShapes.length])} />
                {game.top && <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-(--discovery-gold) px-1.5 py-0.5 text-[10px] font-semibold text-(--discovery-gold-ink)"><Trophy className="size-2.5" />TOP赚钱</span>}
                <span className="game-discovery-caption absolute inset-x-0 bottom-0 block px-2.5 pb-2.5 pt-10">
                  <span className="block truncate text-[13px] font-semibold">{game.name}</span>
                  <span className="template-card-meta mt-1 flex items-center justify-between gap-2 text-[10px] opacity-80">
                    <span className="truncate">{game.tag}</span>
                    {game.plays !== undefined && <span className="flex shrink-0 items-center gap-1"><Gamepad2 className="size-3" />{compactCount(game.plays)}</span>}
                  </span>
                </span>
              </button>
              <div data-testid={`template-actions-${game.name}`} className="template-card-actions invisible pointer-events-none absolute inset-0 z-10 opacity-0 transition-opacity duration-200 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                <button type="button" aria-label={`二创 ${game.name}`} disabled={!onRemixGame} onClick={() => onRemixGame?.(game)} className="pointer-events-auto absolute right-2.5 top-2.5 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-(--discovery-glass-border) bg-(--discovery-glass) px-4 text-sm font-semibold text-(--discovery-ink) shadow-lg backdrop-blur-md transition-colors hover:bg-(--discovery-glass-hover) focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"><Wand2 className="size-4" />二创</button>
                <button type="button" aria-label={`试玩 ${game.name}`} disabled={!onPlay} onClick={() => onPlay?.(game)} className="pointer-events-auto absolute bottom-3 right-3 inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-(--discovery-play) px-5 text-sm font-semibold text-(--discovery-play-ink) shadow-lg transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"><Play className="size-4 fill-current" />试玩</button>
              </div>
            </article>;
          })}
        </div>
        {visible.length === 0 && <p className="py-16 text-center text-sm text-muted-foreground">{genre === "我的游戏" ? "你创作的游戏完成后会显示在这里。" : "没有匹配的游戏模板，请更换分类或关键词。"}</p>}
        {visible.length > 0 && <p className={cn(sample, "mt-2")}>“TOP赚钱”与试玩人数为版式示例，不代表真实收益或流量。</p>}
      </>}

      {section === "资讯" && (selectedPost ? <NewsArticleDetail key={selectedPost.id} post={selectedPost} posts={newsPosts} games={games} onBack={() => setSelectedPost(null)} onOpenPost={openPost} onRemix={onRemix} onPlay={onPlay} /> : <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <div aria-label="资讯来源" className="mb-4 flex gap-2 overflow-x-auto pb-1">
            {["推荐", ...communities.map(item => item.name)].map(item => <button key={item} type="button" aria-pressed={newsTab === item} onClick={() => setNewsTab(item)} className={chip(newsTab === item)}>{item}</button>)}
          </div>
          <div className="space-y-3">
            {posts.map(post => <article key={post.id} className="rounded-2xl border border-border/60 bg-card/80 p-4 sm:p-5">
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <span className="grid size-5 shrink-0 place-items-center rounded-md bg-project-mint/15 text-[10px] font-bold text-project-mint">{post.source.slice(0, 1)}</span>
                <span className="font-medium text-foreground/80">{post.source}</span><span aria-hidden="true">·</span><span>{post.date}</span>
              </div>
              <button type="button" onClick={() => openPost(post)} aria-label={`阅读资讯：${post.title}`} className="mt-2.5 block w-full text-left focus-visible:outline-2 focus-visible:outline-ring">
                <h3 className="text-base font-semibold leading-snug transition-colors hover:text-project-mint">{post.title}</h3>
                <p className="mt-2 line-clamp-2 text-[13px] leading-6 text-muted-foreground">{post.summary}</p>
              </button>
              <div className="mt-3 flex flex-wrap gap-1.5">{post.topics.map(topic => <span key={topic} className="rounded-md bg-secondary px-2 py-0.5 text-[11px] text-muted-foreground"># {topic}</span>)}</div>
              <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t border-border/50 pt-3">
                <div className="flex min-w-0 items-center gap-4 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1"><Eye className="size-3.5" />{compactCount(post.views)}</span>
                  <span className="flex items-center gap-1"><MessageSquare className="size-3.5" />{post.comments}</span>
                  <span className="flex items-center gap-1"><Heart className="size-3.5" />{post.likes}</span>
                </div>
                <Button size="sm" onClick={() => onRemix?.(post.prompt)} aria-label={`做同款：${post.title}`} className="h-8 rounded-full bg-project-mint px-3.5 text-xs font-semibold text-background hover:bg-project-mint/90"><Wand2 className="size-3.5" />做同款</Button>
              </div>
            </article>)}
          </div>
          <p className={cn(sample, "mt-4")}>资讯为示例内容，尚未接入真实资讯来源，浏览与互动数字仅作版式展示。</p>
        </div>
        <aside className="space-y-4">
          <section className="rounded-2xl border border-border/60 bg-card/80 p-4">
            <div className="flex items-center justify-between gap-2">
              <div role="tablist" aria-label="热度榜" className="flex gap-4">
                {(["热帖榜", "话题榜"] as const).map(item => <button key={item} type="button" role="tab" aria-selected={hotTab === item} onClick={() => setHotTab(item)} className={cn("text-sm font-semibold transition-colors", hotTab === item ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>{item}</button>)}
              </div>
              <div className="flex rounded-full bg-secondary p-0.5 text-[11px]">
                {(["近7天", "近30天"] as const).map(item => <button key={item} type="button" aria-pressed={hotRange === item} onClick={() => setHotRange(item)} className={cn("rounded-full px-2 py-0.5 transition-colors", hotRange === item ? "bg-background font-medium text-foreground" : "text-muted-foreground")}>{item}</button>)}
              </div>
            </div>
            <ol className="mt-4 space-y-3">
              {hotTab === "热帖榜"
                ? hotPosts.map((post, rank) => <li key={post.id} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-2">
                  <span className={cn("text-sm font-black italic tabular-nums", rank < 3 ? "text-project-mint" : "text-muted-foreground/60")}>{rank + 1}</span>
                  <button type="button" onClick={() => openPost(post)} aria-label={`阅读热帖：${post.title}`} className="min-w-0 text-left focus-visible:outline-2 focus-visible:outline-ring"><span className="line-clamp-2 text-xs font-medium leading-5 hover:text-project-mint">{post.title}</span><span className="mt-0.5 block text-[10px] text-muted-foreground">{post.source} · {compactCount(hotRange === "近7天" ? post.likes : post.views)} 热度</span></button>
                </li>)
                : hotTopics.slice(0, hotRange === "近7天" ? 4 : 6).map((topic, rank) => <li key={topic} className="grid grid-cols-[1.25rem_minmax(0,1fr)] items-center gap-2">
                  <span className={cn("text-sm font-black italic tabular-nums", rank < 3 ? "text-project-mint" : "text-muted-foreground/60")}>{rank + 1}</span>
                  <span className="truncate text-xs font-medium"># {topic}</span>
                </li>)}
            </ol>
          </section>
          <section className="rounded-2xl border border-border/60 bg-card/80 p-4">
            <h3 className="mb-2 text-sm font-semibold">社区</h3>
            {communities.map(item => <button key={item.name} type="button" aria-pressed={newsTab === item.name} onClick={() => setNewsTab(item.name)} className={cn("grid w-full grid-cols-[2rem_minmax(0,1fr)] items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-secondary/70", newsTab === item.name && "bg-secondary")}>
              <span className="grid size-8 place-items-center rounded-lg bg-project-mint/15 text-xs font-bold text-project-mint">{item.name.slice(0, 1)}</span>
              <span className="min-w-0"><span className="block truncate text-xs font-semibold">{item.name}</span><span className="block truncate text-[10px] text-muted-foreground">{item.desc}</span></span>
            </button>)}
          </section>
        </aside>
      </div>)}

      {section === "免费资产" && <>
        <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <div aria-label="资产分类" className="flex min-w-0 gap-2 overflow-x-auto pb-1">
            {["全部", ...propCategories].map(item => <button key={item} type="button" aria-pressed={propCategory === item} onClick={() => setPropCategory(item)} className={chip(propCategory === item)}>{item}</button>)}
          </div>
          <span className="mb-1 shrink-0 text-xs text-muted-foreground"><b className="font-semibold text-foreground">{props.length}</b> 个 3D 道具</span>
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7">
          {props.map(item => <button key={item.id} type="button" onClick={() => setProp(item)} aria-label={`查看 ${item.name}`} className="group min-w-0 text-left">
            <span className="block overflow-hidden rounded-xl bg-(--discovery-paper) ring-1 ring-border/50 transition-shadow group-hover:ring-2 group-hover:ring-project-mint group-focus-visible:ring-2 group-focus-visible:ring-ring">
              <img src={item.image} alt={`${item.name} 四视图`} width={640} height={640} loading="lazy" className="aspect-square w-full object-contain p-1.5 transition-transform duration-300 motion-safe:group-hover:scale-[1.04]" />
            </span>
            <span className="mt-2 block truncate text-xs font-semibold">{item.name}</span>
            <span className="mt-0.5 block text-[11px] text-muted-foreground">{item.category}</span>
          </button>)}
        </div>
        {props.length === 0 && <p className="py-16 text-center text-sm text-muted-foreground">这个分类暂时没有道具。</p>}
        <p className={cn(sample, "mt-5")}>道具为四视图示例预览图，暂不提供 3D 模型文件下载。</p>
      </>}
    </div>

    {!selectedPost && <form onSubmit={submitIdea} className="sticky bottom-4 z-10 mx-auto -mt-20 mb-4 grid w-full max-w-xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-full border border-border bg-popover/95 py-1.5 pl-4 pr-1.5 shadow-lg backdrop-blur">
      <Sparkles aria-hidden="true" className="size-4 text-project-mint" />
      <input aria-label="描述你想做的游戏" placeholder="描述你想做的游戏" value={idea} onChange={event => setIdea(event.target.value)} className="h-9 min-w-0 bg-transparent text-sm outline-hidden placeholder:text-muted-foreground" />
      <Button type="submit" size="icon" aria-label="用这段描述开始创作" disabled={!idea.trim()} className="size-9 rounded-full bg-project-mint text-background hover:bg-project-mint/90"><ArrowUp className="size-4" /></Button>
    </form>}

    <Dialog open={!!prop} onOpenChange={open => !open && setProp(null)}>
      <DialogContent className="max-w-md">
        {prop && <>
          <DialogTitle>{prop.name}</DialogTitle>
          <DialogDescription>{prop.category} · 四视图示例预览，暂不提供 3D 模型文件下载。</DialogDescription>
          <div className="overflow-hidden rounded-xl bg-(--discovery-paper)"><img src={prop.image} alt={`${prop.name} 四视图`} width={640} height={640} className="aspect-square w-full object-contain p-3" /></div>
          <Button onClick={() => { onRemix?.(`做一款以“${prop.name}”（${prop.category}）为核心元素的网页游戏：`); setProp(null); }} className="h-10 rounded-xl"><Wand2 className="size-4" />用它描述一款游戏</Button>
        </>}
      </DialogContent>
    </Dialog>
  </div>;
}
