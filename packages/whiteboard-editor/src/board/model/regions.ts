import { whiteboardRecord } from "@quirekit/whiteboard";
import { fileCard } from "../files/reference";
import { sticky } from "./objects";
import type { Item } from "./types";

/** @param item - Selected shape. @returns Whether its edges can define a standalone image. */
export function canMark(item: Item): boolean {
  return !item.isDeleted && (item.type === "rectangle" || item.type === "frame") &&
    item.width > 0 && item.height > 0 && !item.containerId && !sticky(item) && !fileCard(item);
}

/** @param item - Imported or edited shape. @returns Whether this page exports a crop for this object. */
export function isRegion(item: Item): boolean {
  return whiteboardRecord(item.customData) && item.customData.quirekitExportRegion === true && canMark(item);
}

/** @param item - Editable board object. @param mark - Include its bounds when exporting. @returns A new shape retaining other extension fields. */
export function markRegion(item: Item, mark: boolean): Item {
  const data = whiteboardRecord(item.customData) ? item.customData : {};
  return { ...item, customData: { ...data, quirekitExportRegion: mark } };
}

/** @param selected - Selected objects, possibly including labels or the rest of a frame. @returns One unambiguous export target. */
export function regionTarget(selected: readonly Item[]): Item | undefined {
  const roots = selected.filter(item => !item.containerId);
  if (roots.length === 1 && canMark(roots[0]!)) return roots[0];
  return roots.find(item => item.type === "frame" && canMark(item) && roots.every(other => other === item || other.frameId === item.id));
}

/** @param elements - Scene in paint order. @returns Rows from top to bottom, left to right within each row. */
export function orderedRegions(elements: readonly Item[]): Item[] {
  const sorted = elements.filter(isRegion).sort((a,b) => a.y - b.y);
  const result: Item[] = [];
  // A small alignment error between neighboring posters must not reverse their order.
  for (let i = 0; i < sorted.length;) {
    const first = sorted[i]!;
    let end = i + 1;
    while (end < sorted.length && sorted[end]!.y < first.y + first.height / 2) end++;
    result.push(...sorted.slice(i, end).sort((a,b) => a.x - b.x));
    i = end;
  }
  return result;
}
