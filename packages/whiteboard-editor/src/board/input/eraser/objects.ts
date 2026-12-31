import { fileCard } from "../../files/reference";
import { inkBounds } from "../../model/ink/coverage";
import { boxOf, extentOf, hit, hitOwner, intersects } from "../../model/geometry";
import { candidates } from "../../model/spatial";
import type { Item, Point } from "../../model/types";

/**
 * @param items - Unchanged scene in paint order.
 * @param batch - Previous position followed by the coalesced samples and final pointer position.
 * @param radius - Scene-space tip radius.
 * @param zoom - CSS pixels per scene unit.
 * @param removed - Objects pending removal in the current gesture.
 */
export function eraseObjects(items: readonly Item[], batch: Point[], radius: number, zoom: number, removed: Set<string>): void {
  // Query the scene once per input batch. Tiny tips require more samples, not more full-scene lookups.
  const box = extentOf([batch]);
  const region = { x: box.x - radius, y: box.y - radius, width: box.width + 2 * radius, height: box.height + 2 * radius };
  const nearby = candidates(items, region, boxOf).filter(item => {
    if (item.isDeleted) return false;
    const b = inkBounds(item, boxOf(item)), pad = Number(item.strokeWidth ?? 1) / 2;
    return intersects(region, { x: b.x - pad, y: b.y - pad, width: b.width + 2 * pad, height: b.height + 2 * pad });
  });
  if (!nearby.length) return;

  /** @param point - One disk along the gesture. */
  function dab(point: Point): void {
    let ink = false;
    for (let i = nearby.length - 1; i >= 0; i--) {
      const item = nearby[i]!;
      if (!hit(item, point, radius)) continue;
      // Treat adjacent pen marks as a layer. Never erase through that layer into the note or image below.
      if (item.type === "freedraw") {
        if (!item.locked) removed.add(item.id);
        ink = true;
        continue;
      }
      if (!ink) {
        const root = hitOwner(items, item);
        // A file card stands for a linked document, so only an explicit delete takes it off the board.
        if (!root.locked && !item.locked && !fileCard(root)) removed.add(root.id);
      }
      break;
    }
  }

  const spacing = Math.min(radius, 6 / zoom);
  for (let j = 1; j < batch.length; j++) {
    const start = batch[j - 1]!, end = batch[j]!;
    const dx = end.x - start.x, dy = end.y - start.y;
    // Cap out-of-viewport capture jumps while keeping one-pixel spacing for the smallest tip.
    const steps = Math.min(4096, Math.max(1, Math.ceil(Math.hypot(dx, dy) / spacing)));
    for (let i = 1; i <= steps; i++) dab({ x: start.x + (dx * i) / steps, y: start.y + (dy * i) / steps });
  }
}
