import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GameDiscovery } from "@/components/game-discovery";

afterEach(cleanup);
const games = [
  { name: "Alpha", tag: "动作", image: "/alpha.jpg", desc: "", prompt: "" },
  { name: "Beta", tag: "策略", image: "/beta.jpg", desc: "", prompt: "" },
];
describe("game discovery", () => {
  it("combines genre and case-insensitive trimmed search", () => {
    render(<GameDiscovery games={games} onSelect={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "动作", exact: true }));
    expect(screen.queryByRole("button", { name: "查看 Beta 详情" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "搜索游戏模板" }), { target: { value: " ALPHA " } });
    expect(screen.getByRole("button", { name: "查看 Alpha 详情" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "搜索游戏模板" }), { target: { value: "Beta" } });
    expect(screen.queryByRole("button", { name: "查看 Alpha 详情" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "查看 Beta 详情" })).not.toBeInTheDocument();
  });
  it("opens the selected existing game rather than triggering generation", () => {
    const select = vi.fn();
    render(<GameDiscovery games={games} onSelect={select} />);
    fireEvent.click(screen.getByRole("button", { name: "查看 Beta 详情" }));
    expect(select).toHaveBeenCalledExactlyOnceWith(games[1]);
  });
});