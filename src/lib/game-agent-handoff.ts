import { addCanvasReference, type CanvasReference } from "./canvas-references";

export const assetUses = ["待指定", "玩家角色", "敌人 / NPC", "游戏场景", "道具 / 特效", "界面 / 按钮", "设计参考"] as const;
export type AssetUse = (typeof assetUses)[number];
export function mergeHandoffReferences(current: CanvasReference[], incoming: CanvasReference[]) {
  return incoming.reduce(addCanvasReference, current);
}
export function canReviewDevelopment(text: string, references: CanvasReference[]) {
  return text.trim().length > 0 && references.length > 0;
}
export type DevelopmentBrief = { id: string; text: string; assets: (CanvasReference & { use: AssetUse })[] };
export function createDevelopmentBrief(text: string, references: CanvasReference[], uses: Record<string, AssetUse>): DevelopmentBrief {
  return { id: crypto.randomUUID(), text: text.trim(), assets: references.map(item => ({ ...item, use: uses[item.id] ?? "待指定" })) };
}