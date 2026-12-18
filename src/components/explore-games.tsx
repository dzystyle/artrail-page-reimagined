import { useState } from "react";
import { ArrowUpRight, CornerDownLeft, Maximize2, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { GameDiscovery } from "@/components/game-discovery";
import { GamePlaytest } from "@/components/game-playtest";
import { templateGenres } from "@/lib/game-discovery-data";
import { homeGameRows, moreHomeGames } from "@/lib/home-game-previews";
const imgs = import.meta.glob("@/assets/game-*.jpg", { eager: true, import: "default" }) as Record<string, string>;
const img = (n: number) => Object.entries(imgs).find(([k]) => k.endsWith(`/game-${n}.jpg`))?.[1] ?? "";
const genreDesc: Record<string, string> = {
  射击: "节奏紧凑的射击体验，流畅的操控手感、富有冲击力的打击反馈与层层递进的关卡挑战。",
  平台跳跃: "精准的跳跃手感与层层递进的关卡，检查点、收集物与隐藏路线带来反复挑战的乐趣。",
  视觉小说: "以角色与选择推动的故事体验，分支对话、多结局与章节回看。",
  超休闲: "上手即玩的短局玩法，一根手指就能操作，分数追逐与不断叠加的成长乐趣。",
  竞速: "竞速与对抗的爽快体验，精准的物理反馈与紧张的赛点时刻。",
  恐怖: "有限视野与环境音效营造的紧张氛围，在探索、躲藏与解谜之间推进。",
};
export type ExploreGame = { name: string; tag: string; image: string; desc: string; prompt: string; top?: boolean; community?: boolean; plays?: number };
const base: [string, string][] = [
  ["Iron Rift FPS", "射击"], ["太空蠕虫 3D", "超休闲"], ["Side Scroller", "平台跳跃"], ["侠盗", "视觉小说"],
  ["峡谷赛道", "竞速"], ["超级地牢", "恐怖"], ["穴居人大战荒野", "射击"], ["二维太空蠕虫", "超休闲"],
  ["沙海", "视觉小说"], ["霜垒堡", "平台跳跃"], ["Wildclaw：巨像狩猎", "射击"], ["游戏开发游戏", "超休闲"],
];
const community = [...new Map([...homeGameRows.flatMap(row => row.games), ...moreHomeGames].map(game => [game.title, game])).values()]
  .filter(game => !base.some(([name]) => name === game.title));
export const games: ExploreGame[] = [
  ...base.map(([name, tag], i) => ({ name, tag, image: img(i + 1), community: false })),
  ...community.map((game, i) => ({ name: game.title, tag: templateGenres[i % templateGenres.length] ?? "超休闲", image: game.image, community: true })),
].map(({ name, tag, image, community }, i) => ({
  name, tag, image, community, top: i % 2 === 0, plays: ((i * 7919) % 97 + 3) * 120,
  desc: name === "太空蠕虫 3D"
    ? "在快节奏、竞争激烈的 3D 蠕虫竞技场中吞噬一个鲜活的宇宙。以星尘成长，吞下天体以获得可永久叠加的能力，加速穿越危险区域，并在自由混战或 6v6 团队战中智胜对手蠕虫。"
    : `《${name}》—— ${genreDesc[tag] ?? ""}`,
  prompt: name === "太空蠕虫 3D"
    ? "打造一款精致的、基于浏览器的 Three.js 游戏《太空蠕虫 3D》：这是一款设定在绚丽宇宙战场中的竞技贪吃蛇成长竞技场。玩家持续操控一条光滑、如果冻般的蠕虫，收集能量，撕咬更小的对手，并吞噬会化为身体节段且提供可叠加永久能力的天体。消耗身体长度可以进行加速。包含 12 条蠕虫自由混战和 6v6 团队战、智能 AI 对手、小行星、带警示标记的能量门、引力井、磁铁/护盾/免费加速拾取物、王冠悬赏、撕咬连击与播报、星尘外观、本地记录、可选加入的排行榜、小地图、清晰的危险区域与可吞噬物体指示、英文和简体中文 UI、减少动态效果、鼠标/键盘/手柄/双指触控操作、丰富粒子效果、响应式 HUD、自定义音乐和 SFX、快速分阶段加载，以及具有电影感的低眩光照明。"
    : `打造一款基于浏览器的${tag}游戏《${name}》：${genreDesc[tag] ?? ""}包含完整的主菜单、新手引导、可调难度、计分与本地记录、键盘/鼠标/触控操作、响应式 HUD、粒子特效、背景音乐与音效，以及流畅的分阶段加载。`,
}));
export function ExploreGames({ onContinue, onUsePrompt }: { onContinue?: (g: ExploreGame) => void; onUsePrompt?: (g: ExploreGame) => void } = {}) {
  const [open, setOpen] = useState<ExploreGame | null>(null);
  const [play, setPlay] = useState<ExploreGame | null>(null);
  const remix = (game: ExploreGame) => {
    onContinue?.(game);
    onUsePrompt?.({ ...game, prompt: `参考《${game.name}》做一个游戏。\n游戏类型：${game.tag}\n玩法参考：${game.desc}` });
  };
  return <section aria-labelledby="explore-games" className="mt-6">
    <div className="mb-4 flex items-center justify-between">
      <h2 id="explore-games" className="text-xl font-semibold">探索游戏</h2>
      <span className="text-xs text-muted-foreground">发现灵感，开始创作</span>
    </div>
    <GameDiscovery games={games} onSelect={setOpen} onPlay={setPlay} onRemix={prompt => onUsePrompt?.({ name: "", tag: "", image: "", desc: "", prompt })} onRemixGame={remix} />
    <Dialog open={!!open} onOpenChange={v => !v && setOpen(null)}>
      <DialogContent className="flex h-[min(860px,calc(100vh-48px))] w-[calc(100vw-48px)] max-w-[1880px] gap-3 rounded-[28px] border-border bg-background p-3 sm:rounded-[28px] [&>button:last-child]:hidden">
        {open && <>
          <div className="relative hidden min-w-0 flex-1 overflow-hidden rounded-2xl bg-card md:block">
            <img src={open.image} alt={open.name} className="size-full object-cover" />
          </div>
          <aside className="flex w-full shrink-0 flex-col rounded-2xl bg-card p-6 md:w-[372px]">
            <div className="flex items-start justify-between gap-3">
              <DialogTitle className="text-2xl font-semibold">{open.name}</DialogTitle>
              <DialogClose aria-label="关闭" className="text-muted-foreground transition-colors hover:text-foreground"><X className="size-6" /></DialogClose>
            </div>
            <DialogDescription className="mt-4 text-base leading-relaxed text-foreground/85">{open.desc}</DialogDescription>
            <div className="mt-4 flex min-h-0 flex-1 flex-col rounded-xl border border-border p-4">
              <p className="text-sm text-muted-foreground">使用 <span className="text-foreground">ArTrail 2.0 Max</span>，一条提示词即可创作</p>
              <p className="mt-4 min-h-0 flex-1 overflow-y-auto text-sm leading-relaxed text-muted-foreground">{open.prompt}</p>
              <button type="button" onClick={() => { onUsePrompt?.(open); setOpen(null); }} className="mt-3 flex items-center gap-1.5 self-end text-sm text-foreground/85 hover:text-foreground"><CornerDownLeft className="size-4" />使用此提示词</button>
            </div>
            <div className="mt-6 flex gap-2.5">
              <Button variant="secondary" className="h-12 flex-1 rounded-xl text-base" onClick={() => window.open(open.image, "_blank", "noopener")}><ArrowUpRight />在新标签中打开</Button>
              <Button variant="secondary" size="icon" aria-label="全屏查看" className="size-12 rounded-xl" onClick={() => window.open(open.image, "_blank", "noopener")}><Maximize2 /></Button>
            </div>
            <Button className="mt-3 h-12 rounded-xl text-base" onClick={() => { onContinue?.(open); setOpen(null); }}>在这款游戏上继续做</Button>
          </aside>
        </>}
      </DialogContent>
    </Dialog>
    <Dialog open={!!play} onOpenChange={value => !value && setPlay(null)}>
      <DialogContent className="h-[calc(100dvh-16px)] w-[calc(100vw-16px)] min-w-0 max-w-[1440px] gap-0 overflow-hidden rounded-2xl border-border bg-background p-0 sm:h-[calc(100dvh-32px)] sm:w-[calc(100vw-32px)] [&>button:last-child]:hidden">
        {play && <>
          <DialogTitle className="sr-only">{play.name} · 试玩</DialogTitle>
          <DialogDescription className="sr-only">通用平台跳跃示例，可开始试玩、重新挑战、全屏或转为二创；不是该模板的完整游戏。</DialogDescription>
          <GamePlaytest template={play} onClose={() => setPlay(null)} onRemix={() => { remix(play); setPlay(null); }} />
        </>}
      </DialogContent>
    </Dialog>
  </section>;
}
