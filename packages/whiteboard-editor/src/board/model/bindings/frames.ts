import { boxOf, center, rotate } from "../geometry";
import type { Item } from "../types";

/** @param item - Moving or newly inserted root. @param frame - Candidate grouping frame.
 * @returns Whether the content center is inside the oriented frame.
 */
export function insideFrame(item: Item, frame: Item): boolean {
  const local = rotate(center(boxOf(item)), center(frame), -Number(frame.angle ?? 0));
  return local.x > frame.x && local.x < frame.x + frame.width && local.y > frame.y && local.y < frame.y + frame.height;
}

/**
 * @param originals - Committed scene before a move or insertion.
 * @param items - Working elements, including the new geometry.
 * @param changed - Only objects touched by this gesture.
 */
export function assignFrames(originals: readonly Item[], items: Map<string, Item>, changed: Set<string>): void {
  const frames = originals.filter((e) => e.type === "frame" && !e.isDeleted && items.has(e.id)).reverse();
  if (!frames.length) return;
  const before = new Map(originals.map((e) => [e.id, e]));
  for (const id of changed) {
    const item = items.get(id),
      prior = before.get(id);
    if (!item || item.locked || item.containerId || item.type === "frame" || item.isDeleted) continue;
    // Restyling, including a manual wrap, must not adopt unrelated overlapping objects.
    if (prior && prior.x === item.x && prior.y === item.y) continue;
    const owner = typeof item.frameId === "string" && items.get(item.frameId);
    if (owner && (changed.has(owner.id) || owner.locked || insideFrame(item, owner))) continue;
    const next = frames.find((f) => !f.locked && !changed.has(f.id) && insideFrame(item, f));
    if ((item.frameId ?? null) !== (next?.id ?? null)) items.set(id, { ...item, frameId: next?.id ?? null });
  }
}
