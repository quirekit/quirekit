import type { WorkbookDrawingAnchor } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { drawingElement, readDrawingAnchor } from "./anchor";
import { emuPerCssPixel } from "../namespaces";
import { defaultXlsxDrawingDigitWidth } from "./axes";
import type { XlsxDrawingLayout, XlsxDrawingAxes, XlsxDrawingRect } from "./types";

const unitsPerDegree = 60_000;
const unitsPerTurn = unitsPerDegree * 360;

/** @param transform - Optional individual DrawingML transform. @returns An angle in degrees, or null for an invalid native attribute. */
export function readDrawingRotation(transform: Element | undefined): number | null {
  if (!transform?.hasAttribute("rot")) return 0;
  const raw = transform.getAttribute("rot")!.trim();
  const units = Number(raw);
  if (!/^[+-]?\d+$/u.test(raw) || !Number.isInteger(units) || units < -2_147_483_648 || units > 2_147_483_647) return null;
  return ((units % unitsPerTurn + unitsPerTurn) % unitsPerTurn) / unitsPerDegree;
}

/** @param rotation - Canonical clockwise angle. @returns Whether the native anchors describe a quarter-turned frame. */
export function xlsxDrawingUsesSwappedAxes(rotation = 0): boolean {
  return rotation >= 45 && rotation < 135 || rotation >= 225 && rotation < 315;
}

/** @param rect - Shape or native position. @returns A rectangle of exchanged dimensions around the same center. */
function swapDrawingAxes({ x, y, width, height }: XlsxDrawingRect): XlsxDrawingRect {
  // Truncating the signed half shift makes the native conversion reversible at integer EMU precision.
  const shift = Math.trunc((width - height) / 2);
  return { x: x + shift, y: y - shift, width: height, height: width };
}

/** @param frame - Native frame. @returns A frame whose leading corner is in the worksheet. */
function keepDrawingAtSheetOrigin(frame: XlsxDrawingRect): XlsxDrawingRect {
  return frame.x < 0 || frame.y < 0 ? { ...frame, x: Math.max(frame.x, 0), y: Math.max(frame.y, 0) } : frame;
}

/** @param left - Saved native frame. @param right - Corresponding transform frame. @returns Whether both encode the same geometry. */
function sameDrawingRect(left: XlsxDrawingRect, right: XlsxDrawingRect): boolean {
  return left.x === right.x && left.y === right.y && left.width === right.width && left.height === right.height;
}

/** @param transform - Native 2D transform. @param allowFlat - Permit a connector extent with one zero axis.
 * @param childCoordinates - Read the input domain of a group transform.
 * @param allowPoint - Permit a collapsed attached connector.
 * @returns The transform frame in the producer's native coordinates, if complete. */
export function readXlsxDrawingTransformRect(transform: Element | undefined, allowFlat = false, childCoordinates = false,
  allowPoint = false): XlsxDrawingRect | undefined {
  const point = drawingElement(transform, childCoordinates ? "chOff" : "off"), size = drawingElement(transform, childCoordinates ? "chExt" : "ext");
  const attributes = [point?.getAttribute("x"), point?.getAttribute("y"), size?.getAttribute("cx"), size?.getAttribute("cy")];
  if (!attributes.every(value => typeof value === "string" && /^[+-]?\d+$/u.test(value.trim()))) return;
  const [x, y, width, height] = attributes.map(Number) as [number, number, number, number];
  if ([x, y, width, height].every(Number.isSafeInteger) && (hasExtent(width, height, allowFlat) || allowPoint && width === 0 && height === 0)) {
    return { x, y, width, height };
  }
}

/** @param width - Native horizontal extent. @param height - Native vertical extent. @param allowFlat - Whether a line may have one zero axis.
 * @returns Whether the supported object has nonempty geometry. */
function hasExtent(width: number, height: number, allowFlat: boolean): boolean {
  return allowFlat ? width >= 0 && height >= 0 && width + height > 0 : width > 0 && height > 0;
}

/** @param layout - Worksheet axis resolver. @param anchor - Native marker pair. @param expected - Native frame inferred from complete transform data.
 * @param fixed - Whether extent comes from the transform and only the start marker can calibrate a font width.
 * @returns A deterministic column metric, preferring geometry corroborated by both the transform and the markers. */
export function compatibleDrawingAxes(layout: XlsxDrawingLayout, anchor: WorkbookDrawingAnchor,
  expected: XlsxDrawingRect | undefined, fixed: boolean): XlsxDrawingAxes {
  const defaults = layout();
  if (!expected) return defaults;
  const { from, to } = anchor;
  const baseline = defaults.bounds(anchor);
  const point = Math.round(from.x * emuPerCssPixel), span = Math.round(to.x * emuPerCssPixel) - point;
  const candidates = new Set<number>([defaultXlsxDrawingDigitWidth]);
  for (const [old, target] of [[baseline.x - point, expected.x - point],
    [fixed ? 0 : baseline.width - span, expected.width - span]]) {
    if (!old || old < 0 || !target || target < 0) continue;
    const width = Math.round(defaultXlsxDrawingDigitWidth * target / old);
    for (const value of [width, width - 1, width + 1]) if (value >= 1 && value <= 256) candidates.add(value);
  }
  let best = defaults, error = Infinity;
  for (const width of candidates) {
    const guess = layout(width), measured = guess.bounds(anchor);
    const difference = Math.abs(expected.x - measured.x) + (fixed ? 0 : Math.abs(expected.width - measured.width));
    if (difference < error) { error = difference; best = guess; }
    if (error === 0) break;
  }
  return error <= 2 * emuPerCssPixel ? best : defaults;
}

/** @param node - Native worksheet anchor. @param transform - Individual object transform. @param sheetId - Worksheet ID.
 * @param rotation - Clockwise angle. @param layout - Saved worksheet dimensions.
 * @param allowFlat - Whether this connector can be horizontal or vertical. @param allowPoint - Whether an attached line can coincide.
 * @returns Model placement before the rotation, regardless of the native anchor convention. */
export function readXlsxDrawingPlacement(node: Element, transform: Element | undefined, sheetId: string, rotation: number,
  layout: XlsxDrawingLayout, allowFlat = false, allowPoint = false): WorkbookDrawingAnchor | undefined {
  const anchor = readDrawingAnchor(node, transform, sheetId, allowFlat, allowPoint);
  if (!anchor || !xlsxDrawingUsesSwappedAxes(rotation)) return anchor;
  const complete = readXlsxDrawingTransformRect(transform, allowFlat), behavior = node.getAttribute("editAs");
  // A one-cell anchor and an equal extent on its transform describe the same unrotated frame.
  if (node.localName === "oneCellAnchor" && (!complete ||
    complete.width === Math.round((anchor.to.x - anchor.from.x) * emuPerCssPixel)
    && complete.height === Math.round((anchor.to.y - anchor.from.y) * emuPerCssPixel))) return anchor;
  if (node.localName === "twoCellAnchor" && behavior === "absolute" && complete) return anchor;
  const fixed = node.localName === "twoCellAnchor" && behavior === "oneCell" && complete !== undefined;
  const expected = complete && swapDrawingAxes(complete);
  const origin = expected && keepDrawingAtSheetOrigin(expected);
  const from = anchor.from;
  const adjusted = !fixed && origin && origin !== expected &&
    (origin.x === expected!.x || from.column === 0 && from.x === 0)
    && (origin.y === expected!.y || from.row === 0 && from.y === 0);
  const axes = compatibleDrawingAxes(layout, anchor, adjusted ? origin : expected, fixed);
  const position = axes.bounds(anchor);
  const frame = fixed ? { ...position, width: complete!.height, height: complete!.width } : position;
  if (!hasExtent(frame.width, frame.height, allowFlat)) return anchor;
  // The saved transform recovers the authoring frame only when the markers exactly encode the origin adjustment.
  const local = adjusted && sameDrawingRect(frame, origin) ? complete! : swapDrawingAxes(frame);
  return axes.anchor(sheetId, local);
}

/** @param anchor - Unrotated model placement. @param rotation - Clockwise angle. @param axes - Final worksheet dimensions.
 * @param allowFlat - Lines carry an explicit transform even when upright and permit one zero axis.
 * @returns Native cell markers and original frame geometry for the transform. */
export function writeXlsxDrawingPlacement(anchor: WorkbookDrawingAnchor, rotation: number | undefined, axes?: XlsxDrawingAxes, allowFlat = false):
  { anchor: WorkbookDrawingAnchor; frame?: XlsxDrawingRect } {
  if (!axes || !rotation && !allowFlat) return { anchor };
  const frame = axes.bounds(anchor);
  // A frame wholly covered by hidden rows or columns remains anchored to its cells.
  if (!hasExtent(frame.width, frame.height, allowFlat)) return { anchor };
  const written = xlsxDrawingUsesSwappedAxes(rotation) ? axes.anchor(anchor.sheetId, keepDrawingAtSheetOrigin(swapDrawingAxes(frame))) : anchor;
  return { anchor: written, frame };
}

/** @param rotation - Canonical clockwise degrees. @param frame - Explicit unrotated frame when available.
 * @param flipHorizontal - Native horizontal mirror. @param flipVertical - Native vertical mirror.
 * @returns Native transform when the frame has an explicit change. */
export function drawingTransformXml(rotation: number | undefined, frame?: XlsxDrawingRect, flipHorizontal = false, flipVertical = false): string {
  if (!rotation && !frame && !flipHorizontal && !flipVertical) return "";
  const attributes = `${rotation ? ` rot="${Math.round(rotation * unitsPerDegree)}"` : ""}${flipHorizontal ? ' flipH="1"' : ""}${flipVertical ? ' flipV="1"' : ""}`;
  return frame ? `<a:xfrm${attributes}><a:off x="${frame.x}" y="${frame.y}"/><a:ext cx="${frame.width}" cy="${frame.height}"/></a:xfrm>`
    : `<a:xfrm${attributes}/>`;
}
