export const canvasTagColors = ["orange", "amber", "red", "green", "violet", "sky", "pink", "neutral"] as const;
export type CanvasTagColor = (typeof canvasTagColors)[number];
export type CanvasTag = { id: string; name: string; color: CanvasTagColor; custom?: boolean };
/** Layer filter: every element, elements without a category, or one category id. */
export type CanvasTagFilter = "all" | "untagged" | (string & {});

export const CANVAS_TAG_NAME_MAX = 12;
export const CANVAS_TAG_LIMIT = 24;

export const defaultCanvasTags: CanvasTag[] = [
  { id: "todo", name: "待完善", color: "orange" },
  { id: "review", name: "待审核", color: "amber" },
  { id: "revise", name: "需修改", color: "red" },
  { id: "final", name: "已定稿", color: "green" },
  { id: "character", name: "人物", color: "violet" },
  { id: "scene", name: "场景", color: "sky" },
  { id: "prop", name: "道具", color: "neutral" },
];

/** Saved tag lists replace the defaults, so deleted custom tags stay deleted after refresh. */
export function loadCanvasTags(saved: unknown): CanvasTag[] {
  if (!Array.isArray(saved)) return defaultCanvasTags;
  return saved.filter((tag): tag is CanvasTag => typeof tag === "object" && tag !== null && typeof tag.id === "string" && typeof tag.name === "string" && canvasTagColors.includes(tag.color));
}

export function createCanvasTag(tags: CanvasTag[], name: string, color: CanvasTagColor, id: string): { tags: CanvasTag[]; tag: CanvasTag } | { error: string } {
  const trimmed = name.trim();
  if (!trimmed) return { error: "请输入标签名称" };
  if (trimmed.length > CANVAS_TAG_NAME_MAX) return { error: `标签名称最多 ${CANVAS_TAG_NAME_MAX} 个字` };
  if (tags.some(tag => tag.name.toLowerCase() === trimmed.toLowerCase())) return { error: "标签已存在" };
  if (tags.length >= CANVAS_TAG_LIMIT) return { error: `最多创建 ${CANVAS_TAG_LIMIT} 个标签` };
  const tag: CanvasTag = { id, name: trimmed, color, custom: true };
  return { tags: [...tags, tag], tag };
}

export function toggleCanvasTag(current: string[] | undefined, tagId: string): string[] {
  const list = current ?? [];
  return list.includes(tagId) ? list.filter(id => id !== tagId) : [...list, tagId];
}

/** Only tags that still exist count, so a deleted tag never leaves an element stuck in a hidden category. */
export function knownTagIds(nodeTags: string[] | undefined, tags: CanvasTag[]): string[] {
  return (nodeTags ?? []).filter(id => tags.some(tag => tag.id === id));
}

export function matchesCanvasTagFilter(nodeTags: string[] | undefined, tags: CanvasTag[], filter: CanvasTagFilter): boolean {
  const known = knownTagIds(nodeTags, tags);
  if (filter === "all") return true;
  if (filter === "untagged") return known.length === 0;
  return known.includes(filter);
}
