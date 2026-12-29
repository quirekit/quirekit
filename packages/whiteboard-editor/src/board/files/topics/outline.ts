import { whiteboardBindingId } from "@quirekit/whiteboard";
import { createMindMapDocument, type MindMapDocument, type MindMapOutline } from "@quirekit/mind-map";
import type { Item } from "../../model/types";

/** @param items - Explicit selection or the visible page, never a mix of both.
 * @param title - Name for a forest with multiple unrelated roots.
 * @returns A spanning forest of the selected labels, or no document for an image-only selection.
 */
export function itemsToTopics(items: readonly Item[], title: string): MindMapDocument | undefined {
  const live = items.filter((item) => !item.isDeleted);
  const labels = new Map<string, string>();
  const children = new Map<string, Set<string>>();
  const incoming = new Set<string>();
  for (const item of live) {
    if (item.type !== "text") continue;
    const text = String(item.originalText ?? item.text ?? "");
    if (!text.trim()) continue;
    const owner = typeof item.containerId === "string" ? item.containerId : item.id;
    labels.set(labels.has(owner) ? item.id : owner, text);
  }
  if (!labels.size) return;
  for (const edge of live) {
    const from = whiteboardBindingId(edge.startBinding),
      to = whiteboardBindingId(edge.endBinding);
    if (!from || !to || from === to || !labels.has(from) || !labels.has(to)) continue;
    const list = children.get(from) ?? new Set<string>();
    list.add(to);
    children.set(from, list);
    incoming.add(to);
  }
  // Resolve actual geometry only for included labels. A clipped connection never discloses its other endpoint.
  const positions = new Map(live.map((item) => [item.id, item]));
  const compare = (a: string, b: string) => {
    const first = positions.get(a),
      second = positions.get(b);
    return first && second ? first.y - second.y || first.x - second.x : 0;
  };
  const ids = [...labels.keys()].sort(compare);
  const seen = new Set<string>();
  /** @param id - Candidate node. @param depth - Depth below a tree root. @returns One topic per visited label. */
  function visit(id: string, depth: number): MindMapOutline {
    seen.add(id);
    const topics: MindMapOutline[] = [];
    if (depth < 63)
      for (const child of [...(children.get(id) ?? [])].sort(compare)) if (!seen.has(child)) topics.push(visit(child, depth + 1));
    return { text: labels.get(id)!, children: topics };
  }
  const roots: MindMapOutline[] = [];
  // Visit natural roots first, then disconnected cycles and over-depth branches in reading order.
  for (const id of [...ids.filter((id) => !incoming.has(id)), ...ids]) if (!seen.has(id)) roots.push(visit(id, 0));
  return createMindMapDocument(roots.length === 1 ? roots[0] : { text: title, children: roots }, { layout: "logical-right" });
}
