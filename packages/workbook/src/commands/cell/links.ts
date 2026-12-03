import { WorkbookError } from "../../model/error";
import type { WorkbookHyperlink, WorkbookStoredHyperlink } from "../../presentation/hyperlink/types";

/** @param hyperlinks - Optional replacement links keyed by matrix coordinates. @param height - Matrix height.
 * @param width - Matrix width. @returns The validated mapping, if link replacement was requested. */
export function workbookMatrixLinks(hyperlinks: readonly WorkbookStoredHyperlink[] | undefined, height: number, width: number) {
  if (!hyperlinks) return;
  const links = new Map<number, WorkbookHyperlink>();
  for (const { row, column, hyperlink } of hyperlinks) {
    const key = row * width + column;
    if (row >= height || column >= width || links.has(key)) {
      throw new WorkbookError("invalid-input", "Supply one hyperlink per cell inside the replacement matrix.");
    }
    links.set(key, hyperlink);
  }
  return links;
}
