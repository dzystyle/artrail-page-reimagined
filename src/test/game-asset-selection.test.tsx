import { useState, type ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GameAssetCanvas } from "@/components/game-asset-canvas";
import type { CanvasNode } from "@/lib/canvas-nodes";

vi.mock("idb-keyval", () => ({ get: vi.fn(async () => undefined), set: vi.fn(async () => undefined) }));
vi.mock("@/components/asset-library-dialog", () => ({ AssetLibraryDialog: () => null }));
vi.mock("@/components/canvas-add-menu", () => ({ CanvasAddMenu: () => null }));
const fitView = vi.fn(async () => undefined);
vi.mock("@xyflow/react", () => ({
  ReactFlowProvider: ({ children }: { children: ReactNode }) => children,
  ReactFlow: () => null,
  Background: () => null,
  BackgroundVariant: { Dots: "dots" },
  useNodesState: (initial: CanvasNode[]) => [...useState(initial), vi.fn()],
  useReactFlow: () => ({ fitView, screenToFlowPosition: vi.fn() }),
}));

afterEach(cleanup);
describe("开发助手请求选择画布资产", () => {
  it("画布已打开时也展开图层，再次请求清除搜索并可引用素材", async () => {
    const onReference = vi.fn();
    const asset = { id: "hero", name: "主角", kind: "角色", url: "/hero.png" };
    const props = { gameId: "game", assets: [asset], onReference };
    const { rerender } = render(<GameAssetCanvas {...props} selectionRequest={0} />);
    await screen.findByRole("button", { name: "显示图层" });
    rerender(<GameAssetCanvas {...props} selectionRequest={1} />);
    await screen.findByRole("button", { name: "定位图层：主角" });
    fireEvent.change(screen.getByRole("textbox", { name: "搜索图层" }), { target: { value: "不存在" } });
    expect(screen.queryByRole("button", { name: "定位图层：主角" })).not.toBeInTheDocument();
    rerender(<GameAssetCanvas {...props} selectionRequest={2} />);
    fireEvent.click(await screen.findByRole("button", { name: "定位图层：主角" }));
    expect(onReference).toHaveBeenCalledWith(asset);
    fireEvent.click(screen.getByRole("button", { name: "隐藏图层" }));
    rerender(<GameAssetCanvas {...props} selectionRequest={3} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "定位图层：主角" })).toBeVisible());
  });
  it("从其他视图进入时等待本机画布载入后显示可选资产", async () => {
    render(<GameAssetCanvas gameId="game" assets={[{ id: "scene", name: "场景", kind: "背景", url: "/scene.png" }]} selectionRequest={1} />);
    expect(await screen.findByRole("button", { name: "定位图层：场景" })).toBeVisible();
  });
});