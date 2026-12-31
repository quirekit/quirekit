import { center } from "../../model/geometry";
import type { Box, Point } from "../../model/types";
import type { WhiteboardFileRelation } from "../types";

/** Current extent of one file card. */
export interface CardBox {
  /** Scene object identity. */ readonly id: string;
  /** Extent in scene units, including a transform in progress. */ readonly box: Box;
}

/** One displayed connection between two cards. */
export interface RelationRoute {
  /** Identity stable across frames. */ readonly key: string;
  /** Host relation. */ readonly relation: WhiteboardFileRelation;
  /** Connected card identities. */ readonly cards: readonly [string, string];
  /** Start, two controls and end of a cubic path. */ readonly points: readonly [Point, Point, Point, Point];
}

/** @param from - Source extent. @param to - Extent of the card using it. @returns A cubic path leaving and entering facing sides. */
export function relationPath(from: Box, to: Box): RelationRoute["points"] {
  const a = center(from), b = center(to);
  const right = b.x >= a.x, below = b.y >= a.y;
  const gapX = right ? to.x - from.x - from.width : from.x - to.x - to.width;
  const gapY = below ? to.y - from.y - from.height : from.y - to.y - to.height;
  // Files read left to right. Leave through the side whenever a curve fits between the columns.
  if (gapX >= Math.min(gapY, 60)) {
    const start = { x: from.x + (right ? from.width : 0), y: a.y }, end = { x: to.x + (right ? 0 : to.width), y: b.y };
    const bend = Math.min(160, Math.max(24, Math.abs(end.x - start.x) / 2)) * (right ? 1 : -1);
    return [start, { x: start.x + bend, y: start.y }, { x: end.x - bend, y: end.y }, end];
  }
  const start = { x: a.x, y: from.y + (below ? from.height : 0) }, end = { x: b.x, y: to.y + (below ? 0 : to.height) };
  const bend = Math.min(160, Math.max(24, Math.abs(end.y - start.y) / 2)) * (below ? 1 : -1);
  return [start, { x: start.x, y: start.y + bend }, { x: end.x, y: end.y - bend }, end];
}

/** @param points - Cubic path. @param t - Position from 0 to 1. @returns The point at that position. */
export function pathPoint(points: RelationRoute["points"], t: number): Point {
  const [a, b, c, d] = points, u = 1 - t;
  const [p, q, r, s] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t] as const;
  return { x: p * a.x + q * b.x + r * c.x + s * d.x, y: p * a.y + q * b.y + r * c.y + s * d.y };
}

/** @param a - Box. @param b - Box. @returns Shared area, or 0. */
function overlap(a: Box, b: Box): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x), height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return width > 0 && height > 0 ? width * height : 0;
}

/**
 * @param points - Cubic path.
 * @param cards - Cards a label should not cover.
 * @param taken - Labels already placed.
 * @param size - Label extent in scene units.
 * @returns The label box covering the least, nearest the middle of the path.
 */
export function labelBox(points: RelationRoute["points"], cards: readonly Box[], taken: readonly Box[], size: { width: number; height: number }): Box {
  let best: Box | undefined, least = Infinity;
  for (const t of [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82, 0.1, 0.9, 0.04, 0.96]) {
    const p = pathPoint(points, t), box = { x: p.x - size.width / 2, y: p.y - size.height / 2, ...size };
    let covered = 0;
    for (const card of cards) covered += overlap(card, box);
    // Two labels on top of each other are unreadable, a card under one still is.
    for (const label of taken) covered += 4 * overlap(label, box);
    // Ignore rounding, so equal positions keep the one nearest the middle.
    if (covered < least * 0.999) {
      best = box;
      least = covered;
    }
    if (!covered) break;
  }
  return best!;
}

/** @param text - Label. @returns Its approximate extent in screen pixels, with padding and border. */
export const labelSize = (text: string): { width: number; height: number } => {
  let width = 18;
  for (const char of text) width += char.charCodeAt(0) > 255 ? 12 : 7;
  return { width: Math.min(180, width), height: 24 };
};

/**
 * @param cards - Every placement on the page, grouped by file.
 * @param relations - Host relations.
 * @returns One route for each card using a file, from the nearest placement of its source.
 */
export function relationRoutes(
  cards: ReadonlyMap<string, readonly CardBox[]>,
  relations: readonly WhiteboardFileRelation[]
): RelationRoute[] {
  const routes: RelationRoute[] = [];
  for (const relation of relations) {
    const sources = cards.get(relation.from), users = cards.get(relation.to);
    if (!sources?.length || !users || relation.from === relation.to) continue;
    for (const user of users) {
      const at = center(user.box);
      let nearest = sources[0]!, distance = Infinity;
      for (const source of sources) {
        const p = center(source.box), d = Math.hypot(p.x - at.x, p.y - at.y);
        if (d < distance) {
          nearest = source;
          distance = d;
        }
      }
      routes.push({
        key: relation.id + "\n" + user.id,
        relation,
        cards: [nearest.id, user.id],
        points: relationPath(nearest.box, user.box)
      });
    }
  }
  return routes;
}
