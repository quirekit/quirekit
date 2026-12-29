import { area, center, path } from "./geometry";
import { groups, stroke, transform } from "./objects";
import type { Item } from "./types";

/** @param items - Expanded selection. @param scope - Group being edited. @returns Independent layout units with their captions and frame contents. */
export function units(items: readonly Item[], scope?: string): Item[][] {
  const map = new Map(items.map((item) => [item.id, item]));
  const rows = new Map<string, Item[]>();
  for (const item of items) {
    const host = map.get(String(item.containerId)) ?? item;
    const frame = map.get(String(host.frameId)) ?? host;
    const group = groups(frame);
    const key = (scope && group.includes(scope) ? group.slice(0, group.indexOf(scope)) : group).at(-1) ?? frame.id;
    const row = rows.get(key) ?? [];
    row.push(item);
    rows.set(key, row);
  }
  return [...rows.values()];
}

/** @param items - Paint-ordered objects. @param direction - Horizontal or vertical mirror. @returns Reflected geometry, keeping text legible. */
function flip(items: Item[], direction: string): Item[] {
  const pivot = center(area(items));
  const x = direction === "flipX" ? -1 : 1,
    y = direction === "flipY" ? -1 : 1;
  return items.map((item) => {
    const p = center(area([item]));
    const next = transform(item, { x: (p.x - pivot.x) * (x - 1), y: (p.y - pivot.y) * (y - 1) });
    next.angle = -Number(item.angle ?? 0);
    if (item.type === "image") {
      const scale = Array.isArray(item.scale) ? item.scale : [1, 1];
      next.scale = [x * Number(scale[0]), y * Number(scale[1])];
    }
    if (Array.isArray(item.points))
      return stroke(
        next,
        path(item).map((q) => ({ x: pivot.x + (q.x - pivot.x) * x, y: pivot.y + (q.y - pivot.y) * y }))
      );
    return next;
  });
}

/** @param items - Expanded selection. @param action - Alignment, distribution or reflection. @param scope - Current group boundary. @returns Updated positions with stable IDs. */
export function arrange(items: Item[], action: string, scope?: string): Item[] {
  if (action === "flipX" || action === "flipY") return flip(items, action);
  const rows = units(items, scope).map((members) => ({ members, box: area(members) }));
  const axis = action.endsWith("X") ? "x" : "y",
    size = axis === "x" ? "width" : "height";
  const bounds = area(items);
  const distribute = action.startsWith("space");
  if (rows.length < (distribute ? 3 : 2)) return [];
  const factor = action.startsWith("end") ? 1 : action.startsWith("center") ? 0.5 : 0;
  let start = bounds[axis];
  const gap = (bounds[size] - rows.reduce((n, row) => n + row.box[size], 0)) / (rows.length - 1);
  if (distribute) rows.sort((a, b) => a.box[axis] - b.box[axis]);
  return rows.flatMap(({ box, members }) => {
    const amount = start - box[axis] + factor * (bounds[size] - box[size]);
    if (distribute) start += box[size] + gap;
    return members.map((item) => transform(item, { x: axis === "x" ? amount : 0, y: axis === "y" ? amount : 0 }));
  });
}
