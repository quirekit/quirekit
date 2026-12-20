import type { Box, DiagramPoint, DiagramRoute, Edge, Placement } from "../types.ts";
import { invalid } from "../validation.ts";

/** @param label - Plain editable connector label.
 * @returns Preferred width of the text box, in pixels. */
function captionWidth(label: string) {
  const width = Array.from(label).reduce((total, c) => total + (c.codePointAt(0)! > 255 ? 16 : 9), 24);
  return Math.max(48, width);
}

/** @param edges - Nonadjacent and returning links.
 * @param horizontal - Whether the main direction is horizontal.
 * @returns Reserved area outside the ranks and one lane per detour. */
export function lanes(edges: readonly Edge[], horizontal: boolean) {
  let margin = 0;
  const offsets = new Map<Edge, number>();
  for (const edge of edges) {
    const space = edge.label ? (horizontal ? 32 : captionWidth(edge.label)) : 0;
    offsets.set(edge, margin + space + 8);
    margin += space + 16;
  }
  return { offsets, margin };
}

/** @param edge - Link in the source direction. @param nodes - Ranked positions.
 * @param box - Diagram bounds. @param horizontal - Horizontal main direction.
 * @param reversed - Right-to-left or bottom-to-top. @param offset - Reserved outer lane, if necessary.
 * @param step - Distance between rank centers in pixels.
 * @returns Fallback coordinates for native connectors and an optional editable label. */
export function route(edge: Edge, nodes: Map<string, Placement>, box: Box, horizontal: boolean,
  reversed: boolean, offset: number | undefined, step: number): DiagramRoute {
  /** @param id - Node key. @param source - Whether this port starts a link.
   * @returns Point on the leading or trailing side and the native connector site. */
  function port(id: string, source: boolean) {
    const node = nodes.get(id)!;
    const forward = source !== reversed;
    const x = node.x + node.width * (horizontal ? Number(forward) : 0.5);
    const y = node.y + node.height * (horizontal ? 0.5 : Number(forward));
    const side = horizontal ? (forward ? 3 : 1) : (forward ? 2 : 0);
    return { x, y, site: node.preset === "ellipse" ? side * 2 : side };
  }
  const from = port(edge.from, true), to = port(edge.to, false);
  const points: DiagramPoint[] = [from];
  let x = (from.x + to.x) / 2, y = (from.y + to.y) / 2;
  if (offset !== undefined) {
    // Turn inside the empty half-gaps beside the two ranks, then traverse the reserved exterior lane.
    const node = nodes.get(edge.from)!;
    const gap = (step - (horizontal ? node.width : node.height)) * (reversed ? -0.36 : 0.36);
    if (horizontal) {
      y = box.y + offset;
      points.push({ x: from.x + gap, y: from.y }, { x: from.x + gap, y },
        { x: to.x - gap, y }, { x: to.x - gap, y: to.y });
    } else {
      x = box.x + offset;
      points.push({ x: from.x, y: from.y + gap }, { x, y: from.y + gap },
        { x, y: to.y - gap }, { x: to.x, y: to.y - gap });
    }
  }
  points.push(to);
  const result: DiagramRoute = { ...edge, points, start: from.site, endSite: to.site };
  if (edge.label) {
    const width = captionWidth(edge.label), height = 30;
    if (width > box.width || height > box.height) invalid("Increase the Mermaid bounds or shorten connector labels.");
    const left = horizontal ? x - width / 2 : (offset === undefined ? x + 6 : x - width - 4);
    result.caption = { x: Math.max(box.x, Math.min(box.x + box.width - width, left)),
      y: Math.max(box.y, Math.min(box.y + box.height - height, y - (horizontal ? height + 3 : height / 2))),
      width, height };
  }
  return result;
}
