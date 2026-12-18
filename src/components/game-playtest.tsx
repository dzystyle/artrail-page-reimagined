import { useEffect, useRef, useState } from "react";
import { Maximize, Play, RotateCcw, Wand2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { gameTarget, hasWon, starPositions } from "@/lib/game-workspace";

type PlaytestTemplate = { name: string; tag: string; image: string; desc: string };

export function GamePlaytest({ template, onClose, onRemix }: { template: PlaytestTemplate; onClose: () => void; onRemix: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(false);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const controls = useRef({ left: false, right: false, jump: false });

  useEffect(() => {
    if (!started) return;
    let disposed = false;
    let game: { destroy: (removeCanvas: boolean) => void } | undefined;
    setReady(false);
    setScore(0);
    setError("");
    void import("phaser").then(({ default: Phaser }) => {
      if (disposed || !host.current) return;
      const color = (name: string) => {
        const probe = document.createElement("span");
        probe.style.color = `var(${name})`;
        host.current?.appendChild(probe);
        const rgb = getComputedStyle(probe).color;
        probe.remove();
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx) return 0;
        ctx.fillStyle = rgb;
        ctx.fillRect(0, 0, 1, 1);
        const data = ctx.getImageData(0, 0, 1, 1).data;
        return ((data[0] ?? 0) << 16) + ((data[1] ?? 0) << 8) + (data[2] ?? 0);
      };
      const palette = { bg: color("--surface-deep"), ground: color("--project-mint"), player: color("--link"), star: color("--create"), text: color("--foreground") };
      class PlayScene extends Phaser.Scene {
        player?: Phaser.GameObjects.Rectangle;
        keys: Phaser.Types.Input.Keyboard.CursorKeys | undefined;
        collected = 0;
        create() {
          const g = this.add.graphics();
          g.lineStyle(1, palette.ground, 0.12);
          for (let x = 0; x < 800; x += 40) g.lineBetween(x, 0, x, 450);
          for (let y = 0; y < 450; y += 40) g.lineBetween(0, y, 800, y);
          const platforms = this.physics.add.staticGroup();
          for (const [x, y, w] of [[400, 425, 800], [280, 325, 130], [500, 300, 125], [650, 370, 130]]) {
            if (x === undefined || y === undefined || w === undefined) continue;
            const platform = this.add.rectangle(x, y, w, 16, palette.ground);
            platforms.add(platform);
          }
          this.player = this.add.rectangle(65, 385, 26, 34, palette.player);
          this.physics.add.existing(this.player);
          const body = this.player.body as Phaser.Physics.Arcade.Body;
          body.setCollideWorldBounds(true);
          this.physics.add.collider(this.player, platforms);
          const stars = this.physics.add.staticGroup();
          for (const pos of starPositions) {
            const star = this.add.star(pos.x, pos.y, 5, 7, 15, palette.star);
            stars.add(star);
          }
          this.physics.add.overlap(this.player, stars, (_player, star) => {
            const object = star as Phaser.GameObjects.Star;
            if (!object.active) return;
            object.destroy();
            this.collected += 1;
            if (!disposed) setScore(this.collected);
          });
          this.keys = this.input.keyboard?.createCursorKeys();
          this.input.keyboard?.addCapture(["UP", "LEFT", "RIGHT", "SPACE"]);
          this.add.text(22, 20, "ARTRAIL / PLAYTEST", { fontFamily: "sans-serif", fontSize: "14px", color: `#${palette.text.toString(16).padStart(6, "0")}` });
          if (!disposed) setReady(true);
        }
        override update() {
          if (!this.player || hasWon(this.collected)) return;
          const body = this.player.body as Phaser.Physics.Arcade.Body;
          body.setVelocityX((this.keys?.left.isDown || controls.current.left) ? -220 : (this.keys?.right.isDown || controls.current.right) ? 220 : 0);
          if ((this.keys?.up.isDown || this.keys?.space.isDown || controls.current.jump) && body.blocked.down) body.setVelocityY(-390);
        }
      }
      game = new Phaser.Game({ type: Phaser.AUTO, parent: host.current, width: 800, height: 450, backgroundColor: palette.bg, scene: PlayScene, physics: { default: "arcade", arcade: { gravity: { x: 0, y: 850 } } }, scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, audio: { noAudio: true } });
    }).catch(() => { if (!disposed) setError("示例加载失败，请重新开始。"); });
    return () => { disposed = true; game?.destroy(true); controls.current = { left: false, right: false, jump: false }; };
  }, [started, round]);

  const restart = () => { setStarted(true); setRound(value => value + 1); };
  return <div className="flex h-full min-h-0 w-full min-w-0 flex-col">
    <header className="grid w-full min-w-0 shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border bg-background px-3 py-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <img src={template.image} alt="" width={72} height={72} className="hidden size-10 shrink-0 rounded-lg object-cover ring-1 ring-border sm:block" />
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2"><span className="truncate text-sm font-semibold sm:text-base">{template.name}</span><span className="hidden shrink-0 rounded-full bg-project-mint/10 px-2 py-0.5 text-[10px] font-medium text-project-mint sm:inline">玩法示例</span></div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">星光收集 · <span className="text-create">{score} / {gameTarget}</span></p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <Button type="button" variant="secondary" size="sm" aria-label={`二创 ${template.name}`} onClick={onRemix} className="rounded-full"><Wand2 /><span className="hidden sm:inline">二创</span></Button>
        <Button type="button" variant="ghost" size="icon" aria-label="关闭试玩" onClick={onClose} className="rounded-full"><X /></Button>
      </div>
    </header>

    <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row">
      <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col items-center justify-center gap-3 overflow-y-auto p-3 sm:p-6">
        <div ref={frame} className="relative aspect-video w-full min-w-0 max-w-[1000px] shrink-0 overflow-hidden rounded-xl border border-border bg-surface-deep shadow-lg">
          {!started ? <>
            <img src={template.image} alt={`${template.name} 封面`} className="size-full object-cover" />
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/80 p-5 text-center">
              <span className="rounded-full border border-border bg-card px-3 py-1 text-[10px] font-medium tracking-[0.16em] text-muted-foreground">ARTRAIL / PLAYABLE DEMO</span>
              <h2 className="mt-4 text-2xl font-semibold sm:text-3xl">星光收集</h2>
              <p className="mt-2 max-w-sm text-xs leading-5 text-muted-foreground sm:text-sm">移动、跳跃并收集所有星星，体验平台跳跃与碰撞反馈。</p>
              <Button onClick={() => setStarted(true)} size="lg" className="mt-5 rounded-full px-6"><Play className="fill-current" />开始试玩</Button>
            </div>
          </> : <div ref={host} className="size-full min-w-0 overflow-hidden [&_canvas]:max-w-full" aria-label="星光收集试玩区域" />}
          {started && !ready && !error && <div role="status" className="absolute inset-0 grid place-items-center bg-surface-deep text-sm">加载试玩…</div>}
          {error && <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-surface-deep p-5 text-center"><p className="text-sm">{error}</p><Button onClick={restart}><RotateCcw />重新开始</Button></div>}
          {hasWon(score) && <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/90 p-5 text-center"><h2 className="text-3xl font-semibold">全部收集！</h2><p className="text-sm text-muted-foreground">已收集 {gameTarget} 颗星星</p><Button onClick={restart}><RotateCcw />再玩一次</Button></div>}
        </div>
        <div className="grid w-full max-w-[1000px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <p className="text-[11px] leading-5 text-muted-foreground sm:text-xs">← → 移动 · ↑ / 空格跳跃</p>
          <div className="flex shrink-0 gap-1">
            <Button variant="ghost" size="icon" aria-label="重新开始" title="重新开始" onClick={restart}><RotateCcw /></Button>
            <Button variant="ghost" size="icon" aria-label="全屏试玩" title="全屏试玩" onClick={() => void frame.current?.requestFullscreen().catch(() => setError("当前浏览器不支持全屏。"))}><Maximize /></Button>
          </div>
        </div>
        {started && <div className="grid w-full max-w-[1000px] grid-cols-3 gap-2 sm:hidden">{([["left", "←"], ["right", "→"], ["jump", "↑"]] as const).map(([key, label]) => <Button key={key} variant="secondary" size="lg" aria-label={key === "jump" ? "跳跃" : key === "left" ? "向左移动" : "向右移动"} className="touch-none" onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); controls.current[key] = true; }} onPointerUp={() => { controls.current[key] = false; }} onPointerCancel={() => { controls.current[key] = false; }}>{label}</Button>)}</div>}
        <p className="max-w-[1000px] text-center text-[11px] leading-5 text-muted-foreground lg:hidden">当前为通用平台跳跃示例，并非《{template.name}》的完整游戏。</p>
      </div>

      <aside className="hidden w-[320px] shrink-0 flex-col border-l border-border bg-card/60 p-5 lg:flex">
        <img src={template.image} alt={`${template.name} 模板封面`} width={640} height={400} className="aspect-[16/10] w-full rounded-xl object-cover ring-1 ring-border" />
        <div className="mt-5 flex items-center gap-2"><span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] text-secondary-foreground">{template.tag}</span><span className="text-[11px] text-muted-foreground">模板灵感</span></div>
        <h2 className="mt-3 text-xl font-semibold">{template.name}</h2>
        <p className="mt-3 line-clamp-5 text-sm leading-6 text-muted-foreground">{template.desc}</p>
        <div className="mt-5 rounded-xl border border-border bg-background/70 p-3 text-xs leading-5 text-muted-foreground">当前试玩为通用平台跳跃示例，用于体验操作和试玩流程，并非该模板的完整游戏。</div>
        <Button onClick={onRemix} className="mt-auto h-11 w-full rounded-xl"><Wand2 />基于此模板二创</Button>
      </aside>
    </div>
  </div>;
}
