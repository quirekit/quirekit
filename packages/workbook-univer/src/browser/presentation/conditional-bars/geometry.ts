import type { WorkbookConditionalBarDrawing } from "@quirekit/workbook";

/** Trailing gradient-stop alpha as a hex channel, shared by the grid and file output. */
export const gridDataBarFade = "24";

/** @param cell - Complete cell or merge rectangle in 96 DPI worksheet pixels.
 * @param bar - Bar and zero position relative to its cell.
 * @returns Insets, fill and zero-axis geometry before viewport or page transforms. */
export function projectGridDataBar(cell: { x: number; y: number; width: number; height: number }, bar: WorkbookConditionalBarDrawing) {
  const inset = 2;
  const width = cell.width - 2 * inset, height = cell.height - 2 * inset;
  if (width <= 0 || height <= 0) return;
  const x = cell.x + inset, y = cell.y + inset;
  const left = x + width * bar.left, right = x + width * bar.right;
  return {
    fill: right > left ? { x: left, y, width: right - left, height } : undefined,
    axis: bar.axis === undefined ? undefined : { x: x + width * bar.axis, y, height }
  };
}
