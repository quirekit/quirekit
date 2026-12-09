import type { QuireTextPaintCommand } from "../core/display-list";
import { formatSvgNumber, sanitizeSvgId } from "./format";
import type { SvgNodeDescription } from "./node";
import { describeGradient } from "./path-paint";

/**
 * Resolves the paint for a text fill or stroke: a stroke matching the fill
 * color shares the fill gradient, as synthetic bold strokes do.
 *
 * @param command - Text-like command.
 * @param color - Fill or stroke color token.
 * @returns Gradient reference or color.
 */
export function resolveSvgTextPaint(command: QuireTextPaintCommand, color: string): string {
  return command.fillGradient !== undefined && color === command.fillStyle ? `url(#${sanitizeSvgId(command.id)}-text-gradient)` : color;
}

/**
 * Describes the group wrapping a text element that has a fill gradient or a
 * shadow. The gradient lives in the text's paint-local space; the shadow filter
 * sits on the group so fill and outline cast one shadow.
 *
 * @param command - Paint-local text command (after width unscaling).
 * @param region - Command bounds in final coordinates, for the filter region.
 * @returns Wrapping group without the text child, or undefined when no effect applies.
 */
export function describeSvgTextEffects(command: QuireTextPaintCommand, region: QuireTextPaintCommand["rect"]): SvgNodeDescription | undefined {
  const { fillGradient, shadow } = command;
  if (fillGradient === undefined && shadow === undefined) return undefined;
  const id = sanitizeSvgId(command.id);
  const defs: SvgNodeDescription[] = fillGradient === undefined ? [] : [describeGradient(`${id}-text-gradient`, fillGradient)];
  if (shadow !== undefined) {
    // Glyph ink and the blurred shadow may extend past the line box.
    const margin = region.height + shadow.blur + Math.hypot(shadow.offsetX, shadow.offsetY);
    defs.push({ tag: "filter", attrs: { id: `${id}-text-shadow`, filterUnits: "userSpaceOnUse", x: formatSvgNumber(region.x - margin),
      y: formatSvgNumber(region.y - margin), width: formatSvgNumber(region.width + margin * 2), height: formatSvgNumber(region.height + margin * 2) },
    children: [{ tag: "feDropShadow", attrs: { dx: formatSvgNumber(shadow.offsetX), dy: formatSvgNumber(shadow.offsetY),
      stdDeviation: formatSvgNumber(shadow.blur / 2), "flood-color": shadow.color } }] });
  }
  return { tag: "g", attrs: shadow === undefined ? {} : { filter: `url(#${id}-text-shadow)` }, children: [{ tag: "defs", attrs: {}, children: defs }] };
}
