import { describe, expect, it } from "vitest";
import { captureFileName, cropFor, fitScale, formatClock, isPreviewHost, parsePreviewEvent, playUrl, previewDevices } from "@/lib/game-preview";
import { SCENE_SOURCE, withSceneBridge } from "@/lib/scene-tree";

describe("试玩工具栏", () => {
  it("设备画面只缩小不放大，放不下时按较紧的一边缩放", () => {
    const phone = previewDevices.find(device => device.id === "phone-portrait")!;
    expect(fitScale({ width: 1200, height: 1000 }, phone)).toBe(1);
    expect(fitScale({ width: 1200, height: 470 }, phone)).toBeCloseTo(0.5);
    expect(fitScale({ width: 243, height: 2000 }, phone)).toBeCloseTo(0.5);
    expect(fitScale({ width: 0, height: 0 }, phone)).toBe(0);
  });
  it("真机试玩链接指向手机试玩页，并识别预览地址", () => {
    expect(playUrl("https://artrail.example/", "abc-1")).toBe("https://artrail.example/play/abc-1");
    expect(isPreviewHost("id-preview--4b7f.lovable.app")).toBe(true);
    expect(isPreviewHost("localhost")).toBe(true);
    expect(isPreviewHost("artrail-page-reimagined.lovable.app")).toBe(false);
  });
  it("截图与录屏文件名去掉非法字符并带时间", () => {
    expect(captureFileName("《坦克/大战》 基地:守卫", "png", new Date(2026, 11, 29, 16, 4, 5))).toBe("《坦克-大战》-基地-守卫-20261229-160405.png");
    expect(captureFileName("  ", "webm", new Date(2026, 0, 2, 3, 4, 5))).toBe("game-20260102-030405.webm");
    expect(formatClock(65)).toBe("01:05");
  });
  it("只接受游戏画面发来的合法截图与录屏结果", () => {
    const png = "data:image/png;base64," + "A".repeat(80);
    expect(parsePreviewEvent({ source: "other", type: "shot", url: png })).toBeNull();
    expect(parsePreviewEvent({ source: SCENE_SOURCE, type: "tree", nodes: [] })).toBeNull();
    expect(parsePreviewEvent({ source: SCENE_SOURCE, type: "shot", url: png })).toEqual({ kind: "shot", url: png });
    expect(parsePreviewEvent({ source: SCENE_SOURCE, type: "shot", url: "javascript:alert(1)" })).toEqual({ kind: "shot-failed" });
    expect(parsePreviewEvent({ source: SCENE_SOURCE, type: "shot", error: "blocked" })).toEqual({ kind: "shot-failed" });
    expect(parsePreviewEvent({ source: SCENE_SOURCE, type: "clip", started: true })).toEqual({ kind: "clip-started" });
    expect(parsePreviewEvent({ source: SCENE_SOURCE, type: "clip", error: "none" })).toEqual({ kind: "clip-failed" });
    expect(parsePreviewEvent({ source: SCENE_SOURCE, type: "clip", buffer: new ArrayBuffer(8), mime: "text/html" })).toMatchObject({ kind: "clip", mime: "video/webm" });
  });
  it("共享当前标签页时裁到试玩画面，共享其他内容时保留整幅画面", () => {
    const region = { left: 400, top: 100, width: 800, height: 500 };
    expect(cropFor(region, { width: 1600, height: 900 }, { width: 3200, height: 1800 }, "browser")).toEqual({ left: 800, top: 200, width: 1600, height: 1000 });
    expect(cropFor(region, { width: 1600, height: 900 }, { width: 1920, height: 1080 }, "monitor")).toEqual({ left: 0, top: 0, width: 1920, height: 1080 });
    expect(cropFor({ ...region, width: 5000 }, { width: 1600, height: 900 }, { width: 1600, height: 900 }, "browser").width).toBe(1200);
  });
  it("截图与录屏指令随场景桥一起注入游戏画面", () => {
    const html = withSceneBridge("<html><body><canvas></canvas></body></html>");
    expect(html).toContain('d.type==="capture"');
    expect(html).toContain('d.type==="record"');
  });
});
