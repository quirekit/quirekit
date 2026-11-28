import type { OFDBox } from "../../model/types";
import { onlyClipAttributes, sourceFilledClipPath } from "../clipping/filled-path";
import { parseSourceBoundary } from "../model/boundary";
import { parseSourceMatrix, sameSourceMatrix, sourceIdentity } from "../model/matrix";
import { sourceChild } from "../xml/parse";
import type { SourceElement } from "../xml/types";

/**
 * Recognizes one filled rectangular text clip whose origin can be safely rebased.
 * @param node - Native text drawing with its original page-space boundary.
 * @returns Original clip path and its fixed page rectangle, or undefined for other clipping.
 */
export function sourceTextRectangleClip(
  node: SourceElement
): { path: SourceElement; box: OFDBox } | undefined {
  const clips = sourceChild(node, "Clips");
  if (!clips || clips.children.length !== 1 || sourceChild(node, "Border") || !identity(node) || !onlyClipAttributes(clips, ["TransFlag"])
    || ![undefined, "true", "false"].includes(clips.attributes.get("TransFlag")?.value)) return undefined;
  const clip = sourceFilledClipPath(clips.children[0]!);
  if (!clip || !identity(clip.area) || !identity(clip.path)) return undefined;
  const { data, path } = clip;
  if (path.attributes.get("Fill")?.value !== "true" || path.attributes.get("Stroke")?.value !== "false") return undefined;
  const boundary = path.attributes.get("Boundary")?.value, origin = node.attributes.get("Boundary")?.value;
  if (!boundary || !origin) return undefined;
  let box: OFDBox, object: OFDBox;
  try { box = parseSourceBoundary(boundary); object = parseSourceBoundary(origin); }
  catch { return undefined; }
  const tokens = data.trim().split(/\s+/u);
  const expected = ["M", 0, 0, "L", box.width, 0, "L", box.width, box.height, "L", 0, box.height, "C"];
  if (box.width <= 0 || box.height <= 0 || tokens.length !== expected.length
    || expected.some((value, index) => typeof value === "string" ? tokens[index] !== value : Number(tokens[index]) !== value)) return undefined;
  return { path, box: Object.freeze({ x: object.x + box.x, y: object.y + box.y, width: box.width, height: box.height }) };
}

/** Checks for an absent or identity local matrix. @param node - Native clip or text node. @returns Whether simple origin translation is sufficient. */
function identity(node: SourceElement): boolean {
  try { return sameSourceMatrix(parseSourceMatrix(node.attributes.get("CTM")?.value), sourceIdentity); }
  catch { return false; }
}
