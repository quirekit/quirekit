import { workbookColumnPixels as gridColumnWidth, workbookDimensionMaximum, type WorkbookDimensionAxis } from "@quirekit/workbook";

export { gridColumnWidth };

/** @param axis - Heading being sized. @param size - Native workbook dimension. @param digitWidth - Normal font's digit width.
 * @returns Unscaled worksheet CSS pixels. */
export function gridDimensionPixels(axis: WorkbookDimensionAxis, size: number, digitWidth: number): number {
  return axis === "row" ? size * 4 / 3 : gridColumnWidth(size, digitWidth);
}

/** @param axis - Worksheet dimension being sized. @param pixels - Size in unscaled worksheet CSS pixels.
 * @param digitWidth - Normal font's maximum digit width.
 * @returns Positive row points or XLSX digit units within the workbook limits. */
export function workbookSizeFromGrid(axis: WorkbookDimensionAxis, pixels: number, digitWidth: number): number {
  const rounded = Math.max(1, Math.round(pixels));
  const size = axis === "row" ? rounded * 3 / 4 : Math.max(1, Math.round(rounded / digitWidth * 256)) / 256;
  return Math.min(size, workbookDimensionMaximum[axis]);
}
