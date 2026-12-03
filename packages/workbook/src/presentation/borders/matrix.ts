import type { WorkbookPasteOptions } from "../../commands/cell/types";
import { WorkbookError } from "../../model/error";
import { indexWorkbookRanges } from "../../model/range-index";
import { workbookRangeContains } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import { workbookBorderSides } from "../format";
import type { WorkbookRangeBorderOptions } from "../types";

/** @param target - Checked range at the current draft revision.
 * @param options - Border placement and native stroke, or an explicit clear.
 * @param merges - Current merged rectangles intersecting the target.
 * @returns Sparse style matrix for the existing workbook format writer. */
export function workbookRangeBorderMatrix(target: WorkbookRange, { placement, border }: WorkbookRangeBorderOptions,
  merges: readonly WorkbookRange[]): WorkbookPasteOptions | undefined {
  if (merges.some(merge => !workbookRangeContains(target, merge))) {
    throw new WorkbookError("invalid-input", "请选中完整的合并区域后再设置边框。");
  }
  const { sheetId, startRow, endRow, startColumn, endColumn } = target;
  const lookup = border && merges.length ? indexWorkbookRanges(merges, merge => merge) : undefined;
  const styles: NonNullable<WorkbookPasteOptions["formats"]>["styles"] = [];
  const palette = new Map<string, number>();
  const rowOffsets: number[] = [], indexes: (number | null)[][] = [];

  /** @param row - Physical row of the cell. @param column - Physical column of the cell.
   * @returns Shared style index or null when the border placement misses this cell. */
  function formatIndex(row: number, column: number): number | null {
    let merged: WorkbookRange | undefined;
    lookup?.({ sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column }, item => {
      merged = item;
      return true;
    });
    const boundary = { top: row === startRow, right: column === endColumn, bottom: row === endRow, left: column === startColumn };
    // The merged cell owns one visible outline. Individual cells retain the native positions of its exterior segments.
    const sides = workbookBorderSides.filter(side => {
      if (merged && (side === "top" && row !== merged.startRow || side === "bottom" && row !== merged.endRow
        || side === "left" && column !== merged.startColumn || side === "right" && column !== merged.endColumn)) return false;
      if (placement === "all") return true;
      if (placement === "inside") return !boundary[side];
      return (placement === "outside" || placement === side) && boundary[side];
    });
    if (!sides.length) return null;
    const key = sides.join(",");
    const existing = palette.get(key);
    if (existing !== undefined) return existing;
    const index = styles.length;
    const borders = border === null && sides.length === workbookBorderSides.length
      ? null : Object.fromEntries(sides.map(side => [side, border]));
    styles.push({ borders });
    palette.set(key, index);
    return index;
  }

  // Omit empty rows and leave unused columns unassigned so the format writer authorizes only touched positions.
  for (let row = startRow; row <= endRow; row++) {
    const columns = Array.from({ length: endColumn - startColumn + 1 }, (_, index) => formatIndex(row, startColumn + index));
    if (!columns.some(index => index !== null)) continue;
    rowOffsets.push(row - startRow);
    indexes.push(columns);
  }
  if (styles.length) return { rowOffsets, formats: { indexes, styles } };
}
