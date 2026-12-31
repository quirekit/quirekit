import { center, intersects, union } from "../../model/geometry";
import type { Box } from "../../model/types";
import { pathPoint, type RelationPath } from "./path";

const samples = 24, margin = 14, reach = 40;

/** @param points - Cubic path. @returns A box holding its control polygon. */
export function pathBox(points: RelationPath): Box {
  return union(points.map(p => ({ ...p, width: 0, height: 0 })));
}

/** @param points - Cubic path. @param cards - Boxes it should stay out of. @returns Samples behind a card, and the cards that hide them. */
function hidden(points: RelationPath, cards: readonly Box[]): { count: number; behind: Box[] } {
  const extent = pathBox(points), near = cards.filter(card => intersects(card, extent)), behind = new Set<Box>();
  let count = 0;
  if (near.length)
    for (let i = 1; i < samples; i++) {
      const p = pathPoint(points, i / samples);
      const card = near.find(({ x, y, width, height }) => p.x > x && p.x < x + width && p.y > y && p.y < y + height);
      if (card) {
        count++;
        behind.add(card);
      }
    }
  return { count, behind: [...behind] };
}

/**
 * Bows a line around cards standing between its ends. Passing behind one would read as two connections to it.
 *
 * @param points - Direct path.
 * @param cards - Every other card on the page.
 * @returns The direct path when it is clear, otherwise the smallest bow hidden the least.
 */
export function detour(points: RelationPath, cards: readonly Box[]): RelationPath {
  const direct = hidden(points, cards);
  if (!direct.count) return points;
  const [start, b, , end] = points;
  // The path leaves through a side or through the top or bottom. Bow across that direction.
  const sideways = b.y === start.y, around = union(direct.behind), middle = center({ ...start, width: end.x - start.x, height: end.y - start.y });
  const forward = sideways ? Math.sign(b.x - start.x) : Math.sign(b.y - start.y);
  const [low, high, at] = sideways ? [around.y, around.y + around.height, middle.y] : [around.x, around.x + around.width, middle.x];
  let best = points, least = direct.count;
  const bows = [low - margin - at, high + margin - at].flatMap(offset => [1.35, 1.8, 2.6].map(scale => offset * scale));
  for (const bow of bows.sort((p, q) => Math.abs(p) - Math.abs(q))) {
    const ahead = reach * forward;
    const path: RelationPath = sideways
      ? [start, { x: start.x + ahead, y: start.y + bow }, { x: end.x - ahead, y: end.y + bow }, end]
      : [start, { x: start.x + bow, y: start.y + ahead }, { x: end.x + bow, y: end.y - ahead }, end];
    const { count } = hidden(path, cards);
    if (count < least) {
      best = path;
      least = count;
    }
    if (!count) break;
  }
  return best;
}
