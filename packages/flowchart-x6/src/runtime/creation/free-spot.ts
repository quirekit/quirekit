import type { Graph } from "@antv/x6";

/** Clear space kept between a new shape and its neighbours, in world pixels. */
const GAP = 24;

/**
 * Finds where a shape added without an explicit position can sit without covering existing shapes: the requested
 * center when it is free, otherwise the nearest free slot on rings around it, scanning closer rings first.
 * @param graph - Graph whose node boxes are obstacles.
 * @param center - Preferred center in world coordinates, normally the viewport center.
 * @param size - New shape size.
 * @param size.width - Width in world pixels.
 * @param size.height - Height in world pixels.
 * @returns Top-left corner of the chosen slot.
 */
export function freeSpot(graph: Graph, center: { readonly x: number; readonly y: number }, size: { readonly width: number; readonly height: number }): { x: number; y: number } {
  const boxes = graph.getNodes().map(node => node.getBBox());
  /** @param x - Candidate left. @param y - Candidate top. @returns Whether the candidate keeps the gap to every box. */
  const free = (x: number, y: number) => boxes.every(box => x + size.width + GAP <= box.x || box.x + box.width + GAP <= x || y + size.height + GAP <= box.y || box.y + box.height + GAP <= y);
  const start = { x: center.x - size.width / 2, y: center.y - size.height / 2 };
  if (free(start.x, start.y)) return start;
  const stepX = size.width + GAP, stepY = size.height + GAP;
  for (let ring = 1; ring <= 12; ring++) {
    const candidates: { x: number; y: number; distance: number }[] = [];
    for (let dx = -ring; dx <= ring; dx++) for (let dy = -ring; dy <= ring; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
      candidates.push({ x: start.x + dx * stepX, y: start.y + dy * stepY, distance: Math.hypot(dx * stepX, dy * stepY) });
    }
    const found = candidates.sort((a, b) => a.distance - b.distance).find(candidate => free(candidate.x, candidate.y));
    if (found) return { x: found.x, y: found.y };
  }
  return start;
}
