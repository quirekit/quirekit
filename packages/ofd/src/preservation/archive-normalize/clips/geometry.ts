import { sourceFilledClipPath } from "../../clipping/filled-path";
import { OFDSourceError } from "../../error";
import type { SourceElement } from "../../xml/types";
import { clipNumber, clipNumbers, clipUnit } from "./numbers";
import type { ArchiveClipBox, ArchiveClipEdges, ArchiveClipMatrix, ArchiveClipRegion } from "./types";

const identity: ArchiveClipMatrix = [clipUnit, clipUnit, 0n, 0n];
const comparisonScale = clipUnit * clipUnit;

/**
 * Proves that a complete clip is redundant or clips all visible painting.
 * @param drawing - Owning graphic with its full native Boundary and CTM.
 * @param clips - Standard clip sequence.
 * @returns The safe normalization, or undefined when the clip still needs to be retained.
 */
export function classifyArchiveClip(drawing: SourceElement, clips: SourceElement): "covers-boundary" | "empty" | undefined {
  try {
    const [, , width, height] = clipBox(drawing), matrix = clipMatrix(drawing);
    if (!matrix) return undefined;
    let effective: ArchiveClipRegion | undefined;
    // Each proved Clip has one exact Area. Table 34 combines different Clip entries by intersection.
    for (const clip of clips.children) {
      const region = clipRegion(clip, matrix);
      if (!region) return undefined;
      effective = effective === undefined ? region : intersectClipRegions(effective, region);
    }
    if (effective === "empty") return "empty";
    if (effective && effective.left <= 0n && effective.top <= 0n
      && effective.right >= width * comparisonScale && effective.bottom >= height * comparisonScale) return "covers-boundary";
    return undefined;
  } catch (error) {
    if (!(error instanceof OFDSourceError)) throw error;
    return undefined;
  }
}

/** @param clip - Native Clip. @param object - Owning object's transform.
 * @returns The exact transformed region, or undefined for unproved geometry.
 */
function clipRegion(clip: SourceElement, object: ArchiveClipMatrix): ArchiveClipRegion | undefined {
  const filled = sourceFilledClipPath(clip);
  if (!filled) return undefined;
  const { area, path, data } = filled, rule = path.attributes.get("Rule")?.value;
  if (clip.text.trim() || area.text.trim() || path.text.trim()) return undefined;
  if (rule !== undefined && rule !== "NonZero" && rule !== "Even-Odd") return undefined;
  const areaMatrix = clipMatrix(area), pathMatrix = clipMatrix(path);
  if (!areaMatrix || !pathMatrix || pathMatrix.some((value, index) => value !== identity[index])) return undefined;
  const [x, y, width, height] = clipBox(path), shape = clipPathShape(data, width, height);
  if (shape !== "rectangle") return shape;

  // Place Path in Area, then apply the Area transform and the object's standard CTM, without rounding.
  return {
    left: projectEdge(x, areaMatrix[0], areaMatrix[2], object[0], object[2]),
    top: projectEdge(y, areaMatrix[1], areaMatrix[3], object[1], object[3]),
    right: projectEdge(x + width, areaMatrix[0], areaMatrix[2], object[0], object[2]),
    bottom: projectEdge(y + height, areaMatrix[1], areaMatrix[3], object[1], object[3])
  };
}

/** @param data - AbbreviatedData. @param width - Path boundary width. @param height - Path boundary height.
 * @returns Proof that the path covers its own boundary or encloses no area.
 */
function clipPathShape(data: string, width: bigint, height: bigint): "rectangle" | "empty" | undefined {
  const tokens = data.trim().split(/\s+/u);
  if (tokens.length < 7 || tokens.at(-1) !== "C" || (tokens.length - 1) % 3 !== 0) return undefined;
  const vertices: [bigint, bigint][] = [];
  for (let index = 0; index < tokens.length - 1; index += 3) {
    if (tokens[index] !== (index === 0 ? "M" : "L")) return undefined;
    const x = clipNumber(tokens[index + 1]!), y = clipNumber(tokens[index + 2]!);
    vertices.push([x, y]);
  }
  const [startX, startY] = vertices[0]!;
  if (vertices.every(([x]) => x === startX) || vertices.every(([, y]) => y === startY)) return "empty";
  const last = vertices.at(-1)!;
  if (last[0] === startX && last[1] === startY) vertices.pop();
  if (vertices.length !== 4 || new Set(vertices.map(point => point.join(","))).size !== 4) return undefined;
  // Visit all four corners along edges. A bounding box alone would also accept triangles and crossed paths.
  return vertices.every(([x, y], index) => {
    const [nextX, nextY] = vertices[(index + 1) % 4]!;
    return (x === 0n || x === width) && (y === 0n || y === height) && (x === nextX) !== (y === nextY);
  }) ? "rectangle" : undefined;
}

/** @param owner - Graphic or clip Path. @returns A standard ST_Box with positive dimensions. */
function clipBox(owner: SourceElement): ArchiveClipBox {
  const [x, y, width, height] = clipNumbers(owner.attributes.get("Boundary")?.value, 4) as ArchiveClipBox;
  if (width <= 0n || height <= 0n) throw new OFDSourceError("Archive clip requires a positive Boundary.");
  return [x, y, width, height];
}

/** @param owner - Graphic, Area or Path. @returns A proven axis-aligned transform, if supported. */
function clipMatrix(owner: SourceElement): ArchiveClipMatrix | undefined {
  const value = owner.attributes.get("CTM")?.value;
  if (value === undefined) return identity;
  const [a, b, c, d, e, f] = clipNumbers(value, 6) as readonly [bigint, bigint, bigint, bigint, bigint, bigint];
  return b === 0n && c === 0n && a > 0n && d > 0n ? [a, d, e, f] : undefined;
}

/** @param edge - An edge of the placed Path. @param areaScale - Area scale. @param areaOffset - Area translation.
 * @param objectScale - Object scale. @param objectOffset - Object translation.
 * @returns The transformed edge with the same scale factor as the Boundary comparison.
 */
function projectEdge(edge: bigint, areaScale: bigint, areaOffset: bigint, objectScale: bigint, objectOffset: bigint): bigint {
  return (edge * areaScale + areaOffset * clipUnit) * objectScale + objectOffset * comparisonScale;
}

/** @param first - Accumulated clip. @param second - Next clip. @returns Their real intersection, including zero area. */
function intersectClipRegions(first: ArchiveClipRegion, second: ArchiveClipRegion): ArchiveClipRegion {
  if (first === "empty" || second === "empty") return "empty";
  const intersection: ArchiveClipEdges = {
    left: first.left > second.left ? first.left : second.left,
    top: first.top > second.top ? first.top : second.top,
    right: first.right < second.right ? first.right : second.right,
    bottom: first.bottom < second.bottom ? first.bottom : second.bottom
  };
  return intersection.right <= intersection.left || intersection.bottom <= intersection.top ? "empty" : intersection;
}
