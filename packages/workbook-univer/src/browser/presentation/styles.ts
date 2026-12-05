import { BooleanNumber, BorderStyleTypes, HorizontalAlign, VerticalAlign, WrapStrategy, type IStyleData } from "@univerjs/core";
import { defaultWorkbookNormalFont, workbookCellIndentEdges, type WorkbookCellAppearance, type WorkbookCellBorder } from "@quirekit/workbook";

const strokes: Record<WorkbookCellBorder["stroke"], BorderStyleTypes> = {
  thin: BorderStyleTypes.THIN, hair: BorderStyleTypes.HAIR, medium: BorderStyleTypes.MEDIUM, thick: BorderStyleTypes.THICK,
  dotted: BorderStyleTypes.DOTTED, dashed: BorderStyleTypes.DASHED, dashDot: BorderStyleTypes.DASH_DOT,
  dashDotDot: BorderStyleTypes.DASH_DOT_DOT, mediumDashed: BorderStyleTypes.MEDIUM_DASHED, mediumDashDot: BorderStyleTypes.MEDIUM_DASH_DOT,
  mediumDashDotDot: BorderStyleTypes.MEDIUM_DASH_DOT_DOT, slantDashDot: BorderStyleTypes.SLANT_DASH_DOT, double: BorderStyleTypes.DOUBLE
};
const horizontal = {
  left: HorizontalAlign.LEFT, center: HorizontalAlign.CENTER, right: HorizontalAlign.RIGHT,
  justify: HorizontalAlign.JUSTIFIED, distributed: HorizontalAlign.DISTRIBUTED,
  centerContinuous: HorizontalAlign.CENTER, fill: HorizontalAlign.LEFT
};
const vertical = { top: VerticalAlign.TOP, center: VerticalAlign.MIDDLE, bottom: VerticalAlign.BOTTOM,
  justify: VerticalAlign.TOP, distributed: VerticalAlign.TOP };

/** @param value - Authored boolean. @returns Corresponding explicit Univer flag. */
function flag(value: boolean): BooleanNumber {
  return value ? BooleanNumber.TRUE : BooleanNumber.FALSE;
}

/** @param value - An authored edge. @returns Its native grid stroke, if set. */
function edge(value: WorkbookCellBorder | undefined) {
  return value && { s: strokes[value.stroke], cl: { rgb: value.color } };
}

/** @param appearance - Neutral source style. @param indentUnit - Width of three spaces in the workbook Normal font.
 * @returns One renderer style shared by all references to its source index. */
export function gridStyle(appearance: WorkbookCellAppearance, indentUnit: number = defaultWorkbookNormalFont.fontSize): IStyleData {
  const { fontFamily, fontSize, bold, italic, underline, strike, color, background, borders, numberFormat } = appearance;
  const fillAligned = appearance.horizontal === "fill";
  const shrink = !fillAligned && appearance.shrinkToFit === true && appearance.wrap !== true;
  const indent = workbookCellIndentEdges(appearance, indentUnit);
  const indented = indent.left > 0 || indent.right > 0;
  const alignment = appearance.horizontal ?? (indented ? "left" : undefined);
  return {
    ...(fontFamily && { ff: fontFamily }), ...(fontSize && { fs: fontSize }),
    ...(bold !== undefined && { bl: flag(bold) }), ...(italic !== undefined && { it: flag(italic) }),
    ...(underline !== undefined && { ul: { s: flag(underline) } }), ...(strike !== undefined && { st: { s: flag(strike) } }),
    ...(color && { cl: { rgb: color } }), ...(background && { bg: { rgb: background } }),
    ...(alignment && { ht: horizontal[alignment] }),
    ...(indented && { pd: { t: 0, b: 2, l: 2 + indent.left, r: 2 + indent.right } }),
    ...(appearance.vertical && { vt: vertical[appearance.vertical] }),
    ...(fillAligned || appearance.shrinkToFit !== undefined || appearance.wrap === true ? { stf: flag(shrink) } : {}),
    ...(fillAligned || shrink ? { tb: WrapStrategy.CLIP }
      : appearance.wrap !== undefined ? { tb: appearance.wrap ? WrapStrategy.WRAP : WrapStrategy.OVERFLOW } : {}),
    ...(borders && { bd: { t: edge(borders.top), r: edge(borders.right), b: edge(borders.bottom), l: edge(borders.left) } }),
    ...(numberFormat && { n: { pattern: numberFormat } })
  };
}

/** @param owner - Grid document, which owns font availability. @param normal - Workbook's named Normal format.
 * @returns The rounded maximum digit width and indentation unit in CSS pixels. */
export function workbookNormalFontMetrics(owner: Document, normal?: WorkbookCellAppearance): { digitWidth: number; indentUnit: number } {
  const ctx = owner.createElement("canvas").getContext("2d");
  if (!ctx) return { digitWidth: 7, indentUnit: defaultWorkbookNormalFont.fontSize };
  const family = (normal?.fontFamily ?? defaultWorkbookNormalFont.fontFamily).replace(/["\\\r\n]/gu, "");
  const points = normal?.fontSize ?? defaultWorkbookNormalFont.fontSize;
  ctx.font = `${normal?.bold ? "bold " : ""}${points}pt "${family}", sans-serif`;
  const width = Math.max(...[..."0123456789"].map(digit => ctx.measureText(digit).width));
  return { digitWidth: Math.max(1, Math.round(width)), indentUnit: ctx.measureText("   ").width || defaultWorkbookNormalFont.fontSize };
}

/** @param owner - Grid document, which owns font availability. @param normal - Workbook's named Normal format.
 * @returns Maximum rounded digit width in CSS pixels, using the exported Normal font for new files. */
export function maximumDigitWidth(owner: Document, normal?: WorkbookCellAppearance): number {
  return workbookNormalFontMetrics(owner, normal).digitWidth;
}
