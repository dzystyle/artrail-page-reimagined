import { fireEvent, render, screen, cleanup, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GameDiscovery } from "@/components/game-discovery";
import { ExploreGames, games as exploreGames } from "@/components/explore-games";
import { freeProps, newsPosts } from "@/lib/game-discovery-data";

afterEach(cleanup);
const games = [
  { name: "Alpha", tag: "射击", image: "/alpha.jpg", desc: "", prompt: "", top: true, plays: 100 },
  { name: "Beta", tag: "竞速", image: "/beta.jpg", desc: "", prompt: "", community: true, plays: 900 },
];
const openTab = (name: string) => fireEvent.click(screen.getByRole("tab", { name }));
describe("game discovery", () => {
  it("remixes the selected ranking game without opening its details", () => {
    const select = vi.fn();
    const remixGame = vi.fn();
    render(<GameDiscovery games={games} onSelect={select} onRemixGame={remixGame} />);
    fireEvent.click(screen.getByRole("button", { name: "区域玩法热度榜二创 Beta" }));
    expect(remixGame).toHaveBeenCalledExactlyOnceWith(games[1]);
    expect(select).not.toHaveBeenCalled();
  });
  it("hands the ranking cover, name, genre and description to the composer", () => {
    const continueGame = vi.fn();
    const usePrompt = vi.fn();
    render(<ExploreGames onContinue={continueGame} onUsePrompt={usePrompt} />);
    const game = exploreGames[0]!;
    fireEvent.click(screen.getByRole("button", { name: `区域玩法热度榜二创 ${game.name}` }));
    expect(continueGame).toHaveBeenCalledExactlyOnceWith(game);
    expect(usePrompt).toHaveBeenCalledExactlyOnceWith({ ...game, prompt: `参考《${game.name}》做一个游戏。\n游戏类型：${game.tag}\n玩法参考：${game.desc}` });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it("plays or remixes from the template hover actions without opening details", () => {
    const select = vi.fn();
    const play = vi.fn();
    const remixGame = vi.fn();
    render(<GameDiscovery games={games} onSelect={select} onPlay={play} onRemixGame={remixGame} />);
    openTab("模板");
    fireEvent.click(screen.getByRole("button", { name: "试玩 Beta" }));
    expect(play).toHaveBeenCalledExactlyOnceWith(games[1]);
    fireEvent.click(screen.getByRole("button", { name: "二创 Alpha" }));
    expect(remixGame).toHaveBeenCalledExactlyOnceWith(games[0]);
    expect(select).not.toHaveBeenCalled();
  });
  it("opens the template playtest and returns to the composer through remix", () => {
    const continueGame = vi.fn();
    const usePrompt = vi.fn();
    render(<ExploreGames onContinue={continueGame} onUsePrompt={usePrompt} />);
    const game = exploreGames[0]!;
    fireEvent.click(screen.getByRole("tab", { name: "模板" }));
    fireEvent.click(screen.getByRole("button", { name: `试玩 ${game.name}` }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: "星光收集" })).toBeInTheDocument();
    expect(within(dialog).getByText("当前试玩为通用平台跳跃示例，用于体验操作和试玩流程，并非该模板的完整游戏。")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "基于此模板二创" }));
    expect(continueGame).toHaveBeenCalledExactlyOnceWith(game);
    expect(usePrompt).toHaveBeenCalledExactlyOnceWith({ ...game, prompt: `参考《${game.name}》做一个游戏。\n游戏类型：${game.tag}\n玩法参考：${game.desc}` });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it("combines template filters and case-insensitive trimmed search", () => {
    render(<GameDiscovery games={games} onSelect={vi.fn()} />);
    openTab("模板");
    fireEvent.click(screen.getByRole("button", { name: /^射击$/ }));
    expect(screen.queryByRole("button", { name: "查看 Beta 详情" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "搜索游戏模板" }), { target: { value: " ALPHA " } });
    expect(screen.getByRole("button", { name: "查看 Alpha 详情" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "搜索游戏模板" }), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /^社区$/ }));
    expect(screen.queryByRole("button", { name: "查看 Alpha 详情" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "查看 Beta 详情" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^TOP赚钱\s*1$/ }));
    expect(screen.getByRole("button", { name: "查看 Alpha 详情" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "查看 Beta 详情" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^我的游戏$/ }));
    expect(screen.queryByRole("button", { name: /详情$/ })).not.toBeInTheDocument();
  });
  it("opens the selected existing game rather than triggering generation", () => {
    const select = vi.fn();
    const remix = vi.fn();
    render(<GameDiscovery games={games} onSelect={select} onRemix={remix} />);
    openTab("模板");
    fireEvent.click(screen.getByRole("button", { name: "查看 Beta 详情" }));
    expect(select).toHaveBeenCalledExactlyOnceWith(games[1]);
    expect(remix).not.toHaveBeenCalled();
  });
  it("shows three ranking boards starting from the chosen board", () => {
    render(<GameDiscovery games={games} onSelect={vi.fn()} />);
    expect(screen.getAllByRole("region").map(board => board.getAttribute("aria-label"))).toEqual(["区域玩法热度榜", "蓝海机会", "微信小游戏变现"]);
    fireEvent.click(screen.getByRole("button", { name: "社媒爆款榜" }));
    expect(screen.getAllByRole("region").map(board => board.getAttribute("aria-label"))).toEqual(["社媒爆款榜", "全球 H5 精选试玩", "市场风向"]);
  });
  it("filters news by community and hands the article prompt to the composer", () => {
    const remix = vi.fn();
    render(<GameDiscovery games={games} onSelect={vi.fn()} onRemix={remix} />);
    openTab("资讯");
    fireEvent.click(within(screen.getByLabelText("资讯来源")).getByRole("button", { name: "Steam" }));
    const steam = newsPosts.filter(post => post.source === "Steam");
    expect(screen.getAllByRole("article")).toHaveLength(steam.length);
    fireEvent.click(screen.getByRole("button", { name: `做同款：${steam[0]?.title}` }));
    expect(remix).toHaveBeenCalledExactlyOnceWith(steam[0]?.prompt);
  });
  it("opens an article, plays a related game and returns through remix or back", () => {
    const remix = vi.fn();
    const play = vi.fn();
    render(<GameDiscovery games={games} onSelect={vi.fn()} onRemix={remix} onPlay={play} />);
    openTab("资讯");
    const post = newsPosts[0]!;
    fireEvent.click(screen.getByRole("button", { name: `阅读资讯：${post.title}` }));
    expect(screen.getByRole("heading", { name: post.title })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "把这篇灵感变成游戏时，可以保留这三点" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "点赞" }));
    expect(screen.getByRole("button", { name: "取消点赞" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getAllByRole("button", { name: /^立即玩 / })[0]!);
    expect(play).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: `做同款：${post.title}` }));
    expect(remix).toHaveBeenCalledExactlyOnceWith(post.prompt);
    fireEvent.click(screen.getByRole("button", { name: "返回资讯列表" }));
    expect(screen.getByRole("button", { name: `阅读资讯：${post.title}` })).toBeInTheDocument();
  });
  it("moves between related articles without losing the reading context", () => {
    render(<GameDiscovery games={games} onSelect={vi.fn()} />);
    openTab("资讯");
    fireEvent.click(screen.getByRole("button", { name: `阅读资讯：${newsPosts[0]!.title}` }));
    const related = screen.getAllByRole("button", { name: /^阅读相关资讯：/ })[0]!;
    fireEvent.click(related);
    expect(screen.getByRole("button", { name: "返回资讯列表" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: newsPosts[0]!.title })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "相关游戏，立即玩" })).toBeInTheDocument();
  });
  it("counts free props by category", () => {
    render(<GameDiscovery games={games} onSelect={vi.fn()} />);
    openTab("免费资产");
    expect(screen.getAllByRole("button", { name: /^查看 / })).toHaveLength(freeProps.length);
    fireEvent.click(screen.getByRole("button", { name: "载具" }));
    expect(screen.getAllByRole("button", { name: /^查看 / })).toHaveLength(freeProps.filter(item => item.category === "载具").length);
  });
  it("sends only a non-empty trimmed description from the bottom bar", () => {
    const remix = vi.fn();
    render(<GameDiscovery games={games} onSelect={vi.fn()} onRemix={remix} />);
    const input = screen.getByRole("textbox", { name: "描述你想做的游戏" });
    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.submit(input);
    expect(remix).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "  太空射击  " } });
    fireEvent.submit(input);
    expect(remix).toHaveBeenCalledExactlyOnceWith("太空射击");
  });
});
