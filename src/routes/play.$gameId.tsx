import { createFileRoute, Link, notFound, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { getPlayableGame } from "@/lib/games.functions";

export const Route = createFileRoute("/play/$gameId")({
  loader: async ({ params }) => {
    const game = await getPlayableGame({ data: { id: params.gameId } });
    if (!game) throw notFound();
    return game;
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.title} — ArTrail 试玩` : "试玩 — ArTrail";
    const description = loaderData ? `在手机或电脑上直接试玩《${loaderData.title}》。` : "ArTrail 游戏试玩。";
    return { meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, ...(loaderData ? [] : [{ name: "robots", content: "noindex" }])] };
  },
  component: PlayPage,
  notFoundComponent: () => <Notice title="没有找到这款游戏" text="链接可能不完整，或这款游戏已被删除。" />,
  errorComponent: PlayError,
});

function Notice({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return <main className="grid min-h-dvh place-items-center bg-background p-6 text-center"><div className="max-w-sm space-y-3"><h1 className="text-lg font-semibold">{title}</h1><p className="text-sm text-muted-foreground">{text}</p><div className="flex justify-center gap-2 pt-2">{children}<Button asChild variant="outline" size="sm"><Link to="/build" search={{ mode: "build" }}>去 ArTrail 做游戏</Link></Button></div></div></main>;
}

function PlayError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return <Notice title="游戏没有加载出来" text="网络可能不稳定，请重试。"><Button size="sm" onClick={() => { void router.invalidate(); reset(); }}>重试</Button></Notice>;
}

function PlayPage() {
  const game = Route.useLoaderData();
  const router = useRouter();
  if (!game.code) return <Notice title={`《${game.title.replace(/^《|》$/g, "")}》还在制作中`} text="游戏代码生成完成后，重新打开这个链接即可试玩。"><Button size="sm" onClick={() => void router.invalidate()}>刷新</Button></Notice>;
  return <main className="fixed inset-0 bg-black"><h1 className="sr-only">{game.title}</h1><iframe title={`${game.title} 试玩`} sandbox="allow-scripts allow-pointer-lock" srcDoc={game.code} className="size-full border-0" /></main>;
}
