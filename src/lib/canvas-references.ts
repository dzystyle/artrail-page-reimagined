import type { CanvasNode } from "./canvas-nodes";

export type CanvasReference = { id: string; name: string; kind: string; url?: string; content?: string };
export function canvasArtReferences(nodes: CanvasNode[]): CanvasReference[] {
  return nodes.flatMap(node => node.type === "image" && node.data.url && !node.data.partial
    ? [{ id: node.id, name: node.data.name, kind: node.data.kind, url: node.data.url }]
    : []);
}
export function addCanvasReferences(current: CanvasReference[], references: CanvasReference[]): CanvasReference[] {
  return references.reduce(addCanvasReference, current);
}
export function addCanvasReference(current: CanvasReference[], reference: CanvasReference): CanvasReference[] {
  return current.some(item => item.id === reference.id) ? current.map(item => item.id === reference.id ? reference : item) : [...current, reference];
}
