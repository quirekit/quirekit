import { BooleanNumber, BorderStyleTypes, HorizontalAlign, VerticalAlign, WrapStrategy, type IStyleData } from "@univerjs/core";
import { defaultWorkbookNormalFont, workbookCellIndentWidth, type WorkbookCellAppearance, type WorkbookCellBorder } from "@quirekit/workbook";

const strokes: Record<WorkbookCellBorder["stroke"], BorderStyleTypes> = {
  thin: BorderStyleTypes.THIN, hair: BorderStyleTypes.HAIR, medium: BorderStyleTypes.MEDIUM, thick: BorderStyleTypes.THICK,
  dotted: BorderStyleTypes.DOTTED, dashed: BorderStyleTypes.DASHED, dashDot: BorderStyleTypes.DASH_DOT,
  dashDotDot: BorderStyleTypes.DASH_DOT_DOT, mediumDashed: BorderStyleTypes.MEDIUM_DASHED, mediumDashDot: BorderStyleTypes.MEDIUM_DASH_DOT,
  mediumDashDotDot: BorderStyleTypes.MEDIUM_DASH_DOT_DOT, slantDashDot: BorderStyleTypes.SLANT_DASH_DOT, double: BorderStyleTypes.DOUBLE
};
const horizontal = {
  left: HorizontalAlign.LEFT, center: HorizontalAlign.CENTER, right: HorizontalAlign.RIGHT,
  justify: HorizontalAlign.JUSTIFIED, distributed: HorizontalAlign.DISTRIBUTED
};
const vertical = { top: VerticalAlign.TOP, center: VerticalAlign.MIDDLE, bottom: VerticalAlign.BOTTOM };

/** @param value - Authored boolean. @returns Corresponding explicit Univer flag. */
function flag(value: boolean): BooleanNumber {
  return value ? BooleanNumber.TRUE : BooleanNumber.FALSE;
}

/** @param value - An authored edge. @returns Its native grid stroke, if set. */
function edge(value: WorkbookCellBorder | undefined) {
  return value && { s: strokes[value.stroke], cl: { rgb: value.color } };
}

/** @param appearance - Neutral source style. @returns One renderer style shared by all references to its source index. */
export function gridStyle(appearance: WorkbookCellAppearance): IStyleData {
  const { fontFamily, fontSize, bold, italic, underline, strike, color, background, borders, numberFormat } = appearance;
  const shrink = appearance.shrinkToFit === true && appearance.wrap !== true;
  const indent = workbookCellIndentWidth(appearance);
  const alignment = appearance.horizontal ?? (indent ? "left" : undefined);
  const edgeWithIndent = alignment === "right" ? "r" : "l";
  return {
    ...(fontFamily && { ff: fontFamily }), ...(fontSize && { fs: fontSize }),
    ...(bold !== undefined && { bl: flag(bold) }), ...(italic !== undefined && { it: flag(italic) }),
    ...(underline !== undefined && { ul: { s: flag(underline) } }), ...(strike !== undefined && { st: { s: flag(strike) } }),
    ...(color && { cl: { rgb: color } }), ...(background && { bg: { rgb: background } }),
    ...(alignment && { ht: horizontal[alignment] }),
    ...(indent > 0 && { pd: { t: 0, b: 2, l: 2, r: 2, [edgeWithIndent]: 2 + indent } }),
    ...(appearance.vertical && { vt: vertical[appearance.vertical] }),
    ...(appearance.shrinkToFit !== undefined || appearance.wrap === true ? { stf: flag(shrink) } : {}),
    ...(shrink ? { tb: WrapStrategy.CLIP }
      : appearance.wrap !== undefined ? { tb: appearance.wrap ? WrapStrategy.WRAP : WrapStrategy.OVERFLOW } : {}),
    ...(borders && { bd: { t: edge(borders.top), r: edge(borders.right), b: edge(borders.bottom), l: edge(borders.left) } }),
    ...(numberFormat && { n: { pattern: numberFormat } })
  };
}

/** @param owner - Grid document, which owns font availability. @param normal - Workbook's named Normal format.
 * @returns Maximum rounded digit width in CSS pixels, using the exported Normal font for new files. */
export function maximumDigitWidth(owner: Document, normal?: WorkbookCellAppearance): number {
  const ctx = owner.createElement("canvas").getContext("2d");
  if (!ctx) return 7;
  const family = (normal?.fontFamily ?? defaultWorkbookNormalFont.fontFamily).replace(/["\\\r\n]/gu, "");
  const points = normal?.fontSize ?? defaultWorkbookNormalFont.fontSize;
  ctx.font = `${normal?.bold ? "bold " : ""}${points}pt "${family}", sans-serif`;
  const width = Math.max(...[..."0123456789"].map(digit => ctx.measureText(digit).width));
  return Math.max(1, Math.round(width));
}
