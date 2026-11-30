import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GameDevAgent } from "@/components/game-dev-agent";

const hero = { id: "hero", name: "主角", kind: "角色", url: "/hero.png" };
const props = { onRemoveReference: vi.fn(), onCanvas: vi.fn(), onArt: vi.fn(), onReplaceReferences: vi.fn() };
afterEach(cleanup);
describe("游戏开发交互", () => {
  it("斜杠筛选后选择技能只替换命令片段，保留前后需求", () => {
    render(<GameDevAgent {...props} references={[]} />);
    const input = screen.getByRole("textbox", { name: "游戏开发需求" });
    fireEvent.change(input, { target: { value: "制作主角 /image 后续要求", selectionStart: 11 } });
    fireEvent.click(screen.getByRole("option", { name: /aigc-image/ }));
    expect(input).toHaveValue("制作主角 /aigc-image  后续要求");
  });
  it("输入斜杠可用方向键与回车填入，Escape不改变输入", () => {
    render(<GameDevAgent {...props} references={[]} />);
    const input = screen.getByRole("textbox", { name: "游戏开发需求" });
    fireEvent.change(input, { target: { value: "/" } });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(input).toHaveValue("/aigc-image ");
    fireEvent.change(input, { target: { value: "/goal" } });
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input).toHaveValue("/goal");
  });
  it("添加附件后可以移除且不改变开发需求", () => {
    render(<GameDevAgent {...props} references={[]} />);
    const input = screen.getByRole("textbox", { name: "游戏开发需求" });
    fireEvent.change(input, { target: { value: "使用上传的素材" } });
    const fileInput = screen.getByLabelText("添加附件", { selector: "input" });
    fireEvent.change(fileInput, { target: { files: [new File(["asset"], "角色.png", { type: "image/png" })] } });
    expect(screen.getByRole("button", { name: "移除 角色.png" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "移除 角色.png" }));
    expect(screen.queryByRole("button", { name: "移除 角色.png" })).not.toBeInTheDocument();
    expect(input).toHaveValue("使用上传的素材");
  });
  it("没有美术资产时不能检查需求", () => {
    render(<GameDevAgent {...props} references={[]} />);
    fireEvent.change(screen.getByRole("textbox", { name: "游戏开发需求" }), { target: { value: "点击跳跃" } });
    expect(screen.getByRole("button", { name: "检查开发需求" })).toBeDisabled();
  });
  it("检查返回保留需求，确认形成未执行草稿且保留原引用", () => {
    render(<GameDevAgent {...props} references={[hero]} />);
    const input = screen.getByRole("textbox", { name: "游戏开发需求" });
    fireEvent.change(input, { target: { value: "点击主角跳跃" } });
    fireEvent.click(screen.getByRole("button", { name: "检查开发需求" }));
    fireEvent.click(screen.getByRole("button", { name: "返回修改" }));
    expect(input).toHaveValue("点击主角跳跃");
    fireEvent.click(screen.getByRole("button", { name: "检查开发需求" }));
    fireEvent.click(screen.getByRole("button", { name: "确认需求草稿" }));
    expect(screen.getByText("未执行")).toBeInTheDocument();
    expect(screen.getByText("点击主角跳跃")).toBeInTheDocument();
    expect(input).toHaveValue("");
    expect(screen.getByRole("combobox", { name: "资产用途：主角" })).toBeInTheDocument();
  });
  it("恢复草稿前需要确认，取消不覆盖正在编辑的需求", () => {
    const replace = vi.fn();
    render(<GameDevAgent {...props} onReplaceReferences={replace} references={[hero]} />);
    const input = screen.getByRole("textbox", { name: "游戏开发需求" });
    fireEvent.change(input, { target: { value: "原始需求" } });
    fireEvent.click(screen.getByRole("button", { name: "检查开发需求" }));
    fireEvent.click(screen.getByRole("button", { name: "确认需求草稿" }));
    fireEvent.change(input, { target: { value: "正在修改" } });
    fireEvent.click(screen.getByRole("button", { name: "再次编辑" }));
    fireEvent.click(screen.getByRole("button", { name: "取消" }));
    expect(input).toHaveValue("正在修改");
    expect(replace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "再次编辑" }));
    fireEvent.click(screen.getByRole("button", { name: "恢复到输入框" }));
    expect(input).toHaveValue("原始需求");
    expect(replace).toHaveBeenCalledWith([hero]);
  });
});