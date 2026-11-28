import type { OFDBox, OFDMatrix } from "../../model/types";
import { OFDSourceError } from "../../preservation/error";
import { parseSourceMatrix } from "../../preservation/model/matrix";
import type { SourceElement } from "../../preservation/xml/types";

/** Extent given to a drawing without `Boundary`: no clip, in millimetres larger than any paper. */
const unbounded = 100_000;

/**
 * Reads a drawing's boundary and transform, tolerating two producer errors without moving content: a missing
 * `Boundary` places the object at the page origin without clipping, and a negative width or height is turned into the
 * same rectangle with a positive extent, the transform shifted so object space keeps its origin.
 * @param node - Drawing element.
 * @param report - Receives a diagnostic for each tolerated error.
 * @returns Boundary with non-negative extent and the transform from object space into it.
 */
export function readScenePlacement(
  node: SourceElement,
  report?: (message: string) => void
): { readonly boundary: OFDBox; readonly ctm: OFDMatrix } {
  const ctm = parseSourceMatrix(node.attributes.get("CTM")?.value);
  const value = node.attributes.get("Boundary")?.value;

  if (value === undefined) {
    report?.("图元缺少 Boundary，按页面原点、不裁剪显示，不能编辑。");
    return { boundary: Object.freeze({ x: 0, y: 0, width: unbounded, height: unbounded }), ctm };
  }

  const tokens = value.trim().split(/\s+/u).map(Number);

  if (tokens.length !== 4 || !tokens.every(Number.isFinite)) {
    throw new OFDSourceError(`Invalid OFD Boundary: ${value}`);
  }

  const [x, y, width, height] = tokens as [number, number, number, number];
  const shiftX = Math.min(width, 0);
  const shiftY = Math.min(height, 0);

  if (!shiftX && !shiftY) {
    return { boundary: Object.freeze({ x, y, width, height }), ctm };
  }

  report?.("图元 Boundary 的宽或高为负，已按同一矩形显示，不能编辑。");
  return {
    boundary: Object.freeze({
      x: x + shiftX,
      y: y + shiftY,
      width: Math.abs(width),
      height: Math.abs(height)
    }),
    ctm: Object.freeze([
      ctm[0],
      ctm[1],
      ctm[2],
      ctm[3],
      ctm[4] - shiftX,
      ctm[5] - shiftY
    ]) as OFDMatrix
  };
}
