import { SCENE_SOURCE } from "@/lib/scene-tree";

/** Preview toolbar rules for /game: device frames, phone-test links and capture messages. */
export type PreviewDevice = { id: string; label: string; hint: string; width: number; height: number };
export const previewDevices: readonly PreviewDevice[] = [
  { id: "phone-portrait", label: "手机竖屏", hint: "390 × 844", width: 390, height: 844 },
  { id: "phone-landscape", label: "手机横屏", hint: "844 × 390", width: 844, height: 390 },
  { id: "tablet", label: "平板", hint: "1024 × 768", width: 1024, height: 768 },
];
export const MAX_RECORD_SECONDS = 60;

export type Size = { width: number; height: number };
/** Shrinks a device frame to fit the stage; never enlarges it. */
export function fitScale(stage: Size, device: Size, padding = 24): number {
  const width = stage.width - padding * 2, height = stage.height - padding * 2;
  if (width <= 0 || height <= 0) return 0;
  return Math.min(1, width / device.width, height / device.height);
}

export const playPath = (gameId: string) => `/play/${encodeURIComponent(gameId)}`;
export const playUrl = (origin: string, gameId: string) => origin.replace(/\/+$/, "") + playPath(gameId);
/** Addresses a phone on another network usually cannot open without signing in to the editor. */
export const isPreviewHost = (hostname: string) => hostname === "localhost" || hostname.startsWith("127.") || hostname.includes("id-preview--") || hostname.endsWith(".lovableproject.com");

export function captureFileName(title: string, extension: string, at: Date): string {
  const name = title.replace(/[\\/:*?"<>|\s]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "game";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${name}-${at.getFullYear()}${pad(at.getMonth() + 1)}${pad(at.getDate())}-${pad(at.getHours())}${pad(at.getMinutes())}${pad(at.getSeconds())}.${extension}`;
}
export const formatClock = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

export type PreviewEvent =
  | { kind: "shot"; url: string }
  | { kind: "shot-failed" }
  | { kind: "clip-started" }
  | { kind: "clip"; buffer: ArrayBuffer; mime: string }
  | { kind: "clip-failed" };
/** Reads a capture reply from the game frame; anything malformed is ignored. */
export function parsePreviewEvent(data: unknown): PreviewEvent | null {
  if (!data || typeof data !== "object") return null;
  const message = data as Record<string, unknown>;
  if (message["source"] !== SCENE_SOURCE) return null;
  if (message["type"] === "shot") {
    const url = message["url"];
    return typeof url === "string" && url.startsWith("data:image/png;base64,") && url.length > 64 ? { kind: "shot", url } : { kind: "shot-failed" };
  }
  if (message["type"] === "clip") {
    if (message["started"] === true) return { kind: "clip-started" };
    const buffer = message["buffer"], mime = message["mime"];
    return buffer instanceof ArrayBuffer && buffer.byteLength > 0 ? { kind: "clip", buffer, mime: typeof mime === "string" && mime.startsWith("video/") ? mime : "video/webm" } : { kind: "clip-failed" };
  }
  return null;
}

export type Region = { left: number; top: number; width: number; height: number };
/** Maps the stage's on-page rectangle to pixels of a captured tab frame; other surfaces keep the whole frame. */
export function cropFor(region: Region, viewport: Size, frame: Size, surface: string | undefined): Region {
  const full = { left: 0, top: 0, width: frame.width, height: frame.height };
  if (surface !== "browser" || viewport.width <= 0 || viewport.height <= 0) return full;
  const sx = frame.width / viewport.width, sy = frame.height / viewport.height;
  const left = Math.max(0, Math.round(region.left * sx)), top = Math.max(0, Math.round(region.top * sy));
  const width = Math.min(frame.width - left, Math.round(region.width * sx)), height = Math.min(frame.height - top, Math.round(region.height * sy));
  return width > 0 && height > 0 ? { left, top, width, height } : full;
}
