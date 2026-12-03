import type { WorkbookConditionalIcon } from "@quirekit/workbook";
import { DEFAULT_PADDING, DEFAULT_WIDTH, iconMap, type IIconSetType } from "@univerjs/sheets-conditional-formatting";

/** Native conditional glyph size and left inset in logical worksheet pixels. */
export const gridConditionalIconMetrics = Object.freeze({ size: DEFAULT_WIDTH, inset: DEFAULT_PADDING });

/** @param icon - Native icon identity in increasing value order. @returns Index in Univer's display collection. */
export function gridConditionalIconIndex({ set, index }: Pick<WorkbookConditionalIcon, "set" | "index">): number {
  // Univer lists rating bars in increasing order and its other families in decreasing order.
  return set === "4Rating" || set === "5Rating" ? index : iconMap[set as IIconSetType].length - 1 - index;
}

/** @param icon - Workbook icon identity. @returns The corresponding packaged image for menus and output. */
export function gridConditionalIconUrl(icon: Pick<WorkbookConditionalIcon, "set" | "index">): string {
  return iconMap[icon.set as IIconSetType][gridConditionalIconIndex(icon)]!;
}
