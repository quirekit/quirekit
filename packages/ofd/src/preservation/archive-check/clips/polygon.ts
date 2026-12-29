import { sourceFilledClipPath } from "../../clipping/filled-path";
import type { SourceElement } from "../../xml/types";
import { clipNumber, clipNumbers, clipUnit as u } from "./numbers";
import type { ArchiveClipVertex } from "./types";

/** @param node - Area or graphic. @returns Its nonsingular CTM, producing points at clipUnit times the input scale. */
export function archivePointTransform(node: SourceElement) {
  const value = node.attributes.get("CTM")?.value;
  const [a, b, c, d, e, f] = value === undefined ? [u, 0n, 0n, u, 0n, 0n] : clipNumbers(value, 6);
  if (a! * d! === b! * c!) return;
  return (x: bigint, y: bigint, scale: bigint): ArchiveClipVertex =>
    [a! * x + c! * y + e! * scale, b! * x + d! * y + f! * scale];
}

/** @param line - Directed edge start. @param end - Edge end. @param point - Candidate point.
 * @returns Signed twice-area, with no floating-point tolerance.
 */
function side(line: ArchiveClipVertex, end: ArchiveClipVertex, point: ArchiveClipVertex): bigint {
  return (end[0] - line[0]) * (point[1] - line[1]) - (end[1] - line[1]) * (point[0] - line[0]);
}

/**
 * Proves a single convex, filled clipping area. Test every vertex against every supporting
 * line to exclude self-crossings. Limit the quadratic check even on untrusted inputs.
 * @param drawing - Graphic owning the clipping region.
 * @param clips - Native clip sequence.
 * @param width - Width in source units.
 * @param height - Height in source units.
 * @returns Whether to retain the original polygon, remove it, or request further evidence.
 */
export function convexClip(drawing: SourceElement, clips: SourceElement, width: bigint, height: bigint) {
  if (clips.children.length !== 1 || clips.attributes.has("TransFlag")) return;
  const filled = sourceFilledClipPath(clips.children[0]!);
  if (!filled) return;
  const { path, area, data } = filled;
  if (path.attributes.has("CTM") || clips.children[0]!.text.trim() || path.text.trim() || area.text.trim()
    || !["NonZero", "Even-Odd"].includes(path.attributes.get("Rule")?.value ?? "NonZero")) return;
  const object = archivePointTransform(drawing), placement = archivePointTransform(area);
  if (!object || !placement) return;
  const [x, y, w, h] = clipNumbers(path.attributes.get("Boundary")?.value, 4);
  if (w! <= 0n || h! <= 0n) return;
  const tokens = data.trim().split(/\s+/u);
  if (tokens.at(-1) !== "C" || tokens.length > 388 || tokens.length % 3 !== 1) return;
  const polygon: ArchiveClipVertex[] = [];
  for (let i = 0; i < tokens.length - 1; i += 3) {
    if (tokens[i] !== (i ? "L" : "M")) return;
    const placed = placement(x! + clipNumber(tokens[i + 1]!), y! + clipNumber(tokens[i + 2]!), u);
    polygon.push(object(placed[0], placed[1], u * u));
  }
  if (polygon.length && polygon[0]!.every((v, i) => v === polygon.at(-1)![i])) polygon.pop();
  if (polygon.length < 3) return;
  const extentX = width * u * u, extentY = height * u * u;
  const frame: ArchiveClipVertex[] = [[0n, 0n], [extentX, 0n], [extentX, extentY], [0n, extentY]];
  const winding = side(polygon[0]!, polygon[1]!, polygon[2]!);
  if (!winding) return;
  let covers = true;
  // Separating axes of both shapes distinguish positive area from mere edge contact.
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i]!, next = (i + 1) % polygon.length, b = polygon[next]!;
    if (polygon.some((p, j) => j !== i && j !== next && side(a, b, p) * winding <= 0n)) return;
    const sides = frame.map(p => side(a, b, p) * winding);
    if (sides.every(s => s <= 0n)) return;
    if (sides.some(s => s < 0n)) covers = false;
  }
  if (frame.some((a, i) => polygon.every(p => side(a, frame[(i + 1) % 4]!, p) <= 0n))) return;
  return covers ? "covers-boundary" as const : { polygon: true } as const;
}
