import { useEffect, useState } from "react";
import { BrickBash } from "@/components/brick-bash";
import { SkeetHero } from "@/components/skeet-hero";
import { WordRaid } from "@/components/word-raid";
import { pickHeroGame, type HeroGame } from "@/lib/hero-game";

export function RandomHeroGame({ height = 380 }: { height?: number }) {
  const [game, setGame] = useState<HeroGame | null>(null);
  useEffect(() => { setGame(pickHeroGame()); }, []);
  if (game === "skeet") return <SkeetHero height={height} />;
  if (game === "brick") return <BrickBash height={height} />;
  if (game === "raid") return <WordRaid height={height} />;
  return <div style={{ height }} className="w-full" aria-busy="true" />;
}