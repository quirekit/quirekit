import { area, boxOf, scenePoint } from "../model/geometry";
import { selectionViewport } from "../model/viewport";
import type { Box, Item, Point } from "../model/types";
import type { Board } from "../session";

/** @param a - Proposed bounds. @param b - Content already in this spot. @returns Covered scene area. */
function overlap(a: Box, b: Box): number {
  return (
    Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))
  );
}

/** @param board - Surface receiving a click, with no explicit pointer destination.
 * @param items - One complete asset including captions and tape. @returns A nearby center in scene space.
 */
export function clickCenter(board: Board, items: readonly Item[]): Point {
  const { camera, at } = board,
    { k } = camera;
  const { width, height } = area(items),
    viewport = selectionViewport(board.midpoint);
  if (width * k >= viewport.width || height * k >= viewport.height || !board.scene.elements.length) return at;
  const min = scenePoint(camera, viewport),
    gap = 16 / k;
  const maxX = min.x + viewport.width / k - width,
    maxY = min.y + viewport.height / k - height;
  const occupied = board.scene.elements
    .filter((item) => !item.isDeleted && !item.containerId && item.type !== "frame")
    .map(boxOf)
    .map((box) => ({ x: box.x - gap, y: box.y - gap, width: box.width + 2 * gap, height: box.height + 2 * gap }));
  // Score a fixed neighborhood only on click. Keep the first equally good candidate, preferring the center.
  let best = at,
    score = Infinity;
  for (const [dx, dy] of [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2]
  ] as const) {
    const x = Math.max(min.x, Math.min(maxX, at.x - width / 2 + dx * (width + gap * 1.5)));
    const y = Math.max(min.y, Math.min(maxY, at.y - height / 2 + dy * (height + gap * 1.5)));
    const bounds = { x, y, width, height };
    let covered = 0;
    for (const other of occupied) {
      covered += overlap(bounds, other);
      if (covered >= score) break;
    }
    if (covered < score) {
      best = { x: x + width / 2, y: y + height / 2 };
      score = covered;
      if (!score) break;
    }
  }
  return best;
}
