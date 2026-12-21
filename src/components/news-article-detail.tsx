import { useState } from "react";
import { ArrowLeft, CheckCircle2, Clock3, Eye, Heart, MessageSquare, Play, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ExploreGame } from "@/components/explore-games";
import { compactCount, type NewsPost } from "@/lib/game-discovery-data";
import { cn } from "@/lib/utils";

type NewsArticleDetailProps = {
  post: NewsPost;
  posts: NewsPost[];
  games: ExploreGame[];
  onBack: () => void;
  onOpenPost: (post: NewsPost) => void;
  onRemix: ((prompt: string) => void) | undefined;
  onPlay: ((game: ExploreGame) => void) | undefined;
};

export function NewsArticleDetail({ post, posts, games, onBack, onOpenPost, onRemix, onPlay }: NewsArticleDetailProps) {
  const [liked, setLiked] = useState(false);
  const coverFor = (item: NewsPost) => games.find(game => game.tag === item.gameGenre)?.image ?? games[0]?.image ?? "";
  const cover = coverFor(post);
  const relatedGames = [
    ...games.filter(game => game.tag === post.gameGenre),
    ...games.filter(game => game.tag !== post.gameGenre),
  ].slice(0, 3);
  const relatedPosts = posts
    .filter(item => item.id !== post.id)
    .sort((a, b) => {
      const aScore = Number(a.source === post.source) + a.topics.filter(topic => post.topics.includes(topic)).length;
      const bScore = Number(b.source === post.source) + b.topics.filter(topic => post.topics.includes(topic)).length;
      return bScore - aScore;
    })
    .slice(0, 4);
  const likeCount = post.likes + Number(liked);

  return <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
    <article aria-labelledby={`news-title-${post.id}`} className="min-w-0 rounded-2xl border border-border/60 bg-card/80 p-4 sm:p-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <Button type="button" variant="secondary" size="sm" onClick={onBack} className="h-8 w-fit rounded-full px-3 text-xs">
          <ArrowLeft className="size-3.5" />返回资讯列表
        </Button>
        <div className="hidden items-center gap-1.5 text-[11px] text-muted-foreground sm:flex">
          <span>{post.source}</span><span aria-hidden="true">·</span><span>{post.date}</span><span aria-hidden="true">·</span><span>{post.readMinutes} 分钟阅读</span>
        </div>
      </div>

      {cover && <div className="mt-5 overflow-hidden rounded-xl bg-secondary">
        <img src={cover} alt={`${post.title}配图`} width={1280} height={720} fetchPriority="high" className="aspect-video w-full object-cover" />
      </div>}

      <div className="mx-auto max-w-[80ch]">
        <div className="mt-5 flex items-center gap-2 text-[11px] text-muted-foreground sm:hidden">
          <span>{post.source}</span><span aria-hidden="true">·</span><span>{post.date}</span><span aria-hidden="true">·</span><span>{post.readMinutes} 分钟阅读</span>
        </div>
        <h2 id={`news-title-${post.id}`} className="mt-5 text-balance text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{post.title}</h2>
        <div className="mt-4 flex flex-wrap gap-1.5">{post.topics.map(topic => <span key={topic} className="rounded-full bg-secondary px-2.5 py-1 text-[11px] text-muted-foreground"># {topic}</span>)}</div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-y border-border/50 py-3 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><Clock3 className="size-3.5" />示例阅读笔记</span>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1"><Eye className="size-3.5" />{compactCount(post.views)}</span>
            <span className="flex items-center gap-1"><MessageSquare className="size-3.5" />{post.comments}</span>
            <span className="flex items-center gap-1"><Heart className="size-3.5" />{compactCount(likeCount)}</span>
          </div>
        </div>

        <p className="mt-6 text-[15px] font-medium leading-8 text-foreground/90">{post.summary}</p>
        {post.sections.map(section => <section key={section.heading} className="mt-8">
          <h3 className="text-lg font-semibold leading-7">{section.heading}</h3>
          {section.paragraphs.map(paragraph => <p key={paragraph} className="mt-3 text-[15px] leading-8 text-muted-foreground">{paragraph}</p>)}
        </section>)}

        <section aria-labelledby={`takeaways-${post.id}`} className="mt-8 rounded-2xl border border-project-mint/25 bg-project-mint/5 p-5">
          <h3 id={`takeaways-${post.id}`} className="text-base font-semibold">把这篇灵感变成游戏时，可以保留这三点</h3>
          <ul className="mt-4 space-y-3">
            {post.takeaways.map(item => <li key={item} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-2 text-sm leading-6 text-muted-foreground">
              <CheckCircle2 className="mt-1 size-4 shrink-0 text-project-mint" /><span>{item}</span>
            </li>)}
          </ul>
        </section>
        <p className="mt-5 text-[11px] leading-5 text-muted-foreground">本文为示例内容，尚未接入真实资讯来源；浏览、评论与点赞数字仅作版式展示，点赞状态只保留在本次打开页面期间。</p>
      </div>

      <div className="sticky bottom-24 z-10 mx-auto mt-8 flex w-fit max-w-full items-center gap-1 rounded-full border border-border bg-popover/95 p-1.5 shadow-lg backdrop-blur">
        <button type="button" aria-label={liked ? "取消点赞" : "点赞"} aria-pressed={liked} onClick={() => setLiked(value => !value)} className={cn("inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring", liked && "bg-secondary text-project-mint")}>
          <Heart className={cn("size-4", liked && "fill-current")} />{compactCount(likeCount)}
        </button>
        <span className="h-5 w-px bg-border" aria-hidden="true" />
        <span className="hidden items-center gap-1.5 px-3 text-xs text-muted-foreground sm:flex"><MessageSquare className="size-4" />{post.comments} 条讨论</span>
        <Button type="button" size="sm" disabled={!onRemix} onClick={() => onRemix?.(post.prompt)} aria-label={`做同款：${post.title}`} className="h-9 rounded-full bg-project-mint px-4 text-xs font-semibold text-background hover:bg-project-mint/90">
          <Wand2 className="size-4" />做同款
        </Button>
      </div>
    </article>

    <aside className="space-y-4 lg:sticky lg:top-4">
      {relatedGames.length > 0 && <section aria-labelledby="related-games" className="rounded-2xl border border-border/60 bg-card/80 p-4">
        <h3 id="related-games" className="text-sm font-semibold">相关游戏，立即玩</h3>
        <div className="mt-3 space-y-2">
          {relatedGames.map(game => <div key={game.name} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-2.5 rounded-xl p-1.5 transition-colors hover:bg-secondary/50">
            <img src={game.image} alt="" width={96} height={96} loading="lazy" className="size-12 rounded-lg object-cover ring-1 ring-border/50" />
            <div className="min-w-0"><p className="truncate text-xs font-semibold">{game.name}</p><p className="mt-1 truncate text-[10px] text-muted-foreground">{game.tag}</p></div>
            <Button type="button" variant="secondary" size="sm" disabled={!onPlay} onClick={() => onPlay?.(game)} aria-label={`立即玩 ${game.name}`} className="h-8 rounded-lg px-2.5 text-[11px]"><Play className="size-3 fill-current" />立即玩</Button>
          </div>)}
        </div>
        <p className="mt-3 text-[10px] leading-4 text-muted-foreground">试玩为通用玩法示例，并非对应模板的完整游戏。</p>
      </section>}

      <section aria-labelledby="related-posts" className="rounded-2xl border border-border/60 bg-card/80 p-4">
        <h3 id="related-posts" className="text-sm font-semibold">相关资讯</h3>
        <div className="mt-3 space-y-1">
          {relatedPosts.map(item => {
            const itemCover = coverFor(item);
            return <button key={item.id} type="button" onClick={() => onOpenPost(item)} aria-label={`阅读相关资讯：${item.title}`} className="grid w-full grid-cols-[4rem_minmax(0,1fr)] gap-3 rounded-xl p-2 text-left transition-colors hover:bg-secondary/60 focus-visible:outline-2 focus-visible:outline-ring">
              {itemCover && <img src={itemCover} alt="" width={128} height={96} loading="lazy" className="aspect-[4/3] w-16 rounded-lg object-cover ring-1 ring-border/50" />}
              <span className="min-w-0"><span className="line-clamp-2 text-xs font-medium leading-5">{item.title}</span><span className="mt-1.5 block truncate text-[10px] text-muted-foreground">{item.source} · {item.date}</span></span>
            </button>;
          })}
        </div>
      </section>
    </aside>
  </div>;
}
