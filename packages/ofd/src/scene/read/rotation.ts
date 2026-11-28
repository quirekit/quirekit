import type { OFDBox, OFDMatrix } from "../../model/types";
import { sourceChild } from "../../preservation/xml/parse";
import type { SourceElement } from "../../preservation/xml/types";
import type { OFDSceneGraphic, OFDSceneGroup } from "../types";

/**
 * Reads a page's `Area/Rotate`, outside the 2016 schema but written by producers that turn pages: the page's own area,
 * else the document's default page area.
 * @param page - Page root.
 * @param document - Document root.
 * @returns Clockwise quarter turns in degrees, or 0 for none or an unsupported angle.
 */
export function readScenePageRotation(
  page: SourceElement,
  document: SourceElement
): 0 | 90 | 180 | 270 {
  const common = sourceChild(document, "CommonData");
  const area = sourceChild(page, "Area") ?? (common && sourceChild(common, "PageArea"));
  const value = Number(area && sourceChild(area, "Rotate")?.text.trim());
  const turned = ((Math.round(value) % 360) + 360) % 360;
  return turned === 90 || turned === 180 || turned === 270 ? turned : 0;
}

/**
 * Shows a page turned clockwise: its paper with width and height exchanged for a quarter turn, and its graphics in one
 * group rotated onto it. The turned graphics are shown only; they carry no object keys, since editing works in the
 * page's unturned coordinates.
 * @param box - Paper.
 * @param graphics - Page graphics in paper coordinates.
 * @param rotation - Clockwise turn.
 * @returns The turned paper and its single graphic.
 */
export function rotateScenePage(
  box: OFDBox,
  graphics: readonly OFDSceneGraphic[],
  rotation: 90 | 180 | 270
): { box: OFDBox; graphics: readonly OFDSceneGraphic[] } {
  const { x, y, width, height } = box;
  const turned: OFDBox = rotation === 180 ? box : { x, y, width: height, height: width };

  if (!graphics.length) {
    return { box: Object.freeze(turned), graphics: Object.freeze([]) };
  }
  // Maps a paper point onto the turned paper, both measured from the same origin.
  const ctm: OFDMatrix =
    rotation === 90
      ? [0, 1, -1, 0, x + y + height, y - x]
      : rotation === 180
        ? [-1, 0, 0, -1, 2 * x + width, 2 * y + height]
        : [0, -1, 1, 0, x - y, y + x + width];
  const group: OFDSceneGroup = Object.freeze({
    kind: "group",
    boundary: { x: 0, y: 0, width: turned.x + turned.width, height: turned.y + turned.height },
    ctm,
    paint: Object.freeze({
      fill: "none",
      stroke: "none",
      lineWidth: 0,
      dash: Object.freeze([]),
      dashOffset: 0,
      cap: "butt",
      join: "miter",
      miterLimit: 0,
      fillRule: "nonzero",
      opacity: 1
    }),
    clips: Object.freeze([]),
    children: Object.freeze(graphics.map(unkeyed))
  });
  return { box: Object.freeze(turned), graphics: Object.freeze([group]) };
}

/**
 * @param graphic - Graphic.
 * @returns It and its children without object keys.
 */
function unkeyed(graphic: OFDSceneGraphic): OFDSceneGraphic {
  const { key: _key, ...rest } = graphic;
  return Object.freeze(
    rest.kind === "group" ? { ...rest, children: Object.freeze(rest.children.map(unkeyed)) } : rest
  ) as OFDSceneGraphic;
}
