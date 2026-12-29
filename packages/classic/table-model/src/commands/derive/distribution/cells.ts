import type { Node as PMNode } from "@quirekit/pm";
import { createWordTableMap } from "../../../map";
import { wordTableCommandSuccess } from "../../types";
import type { WordTableCommandResult } from "../../types";
import { cloneCellWithAttrs, cloneRowWithAttrs, cloneTableWithRows } from "../node/clone";

/**
 * Rewrites the table attributes and the explicit cells' preferred widths, keeping content and formatting.
 * @param table - Canonical source table.
 * @param tableAttrs - Table attribute updates.
 * @param cellWidth - Preferred width of a cell from its first grid column and span; undefined keeps the cell's own.
 * @returns Updated table, or the source table when nothing changed.
 */
export function writeTableCellWidths(
  table: PMNode,
  tableAttrs: Readonly<Record<string, unknown>>,
  cellWidth: (startColumn: number, gridSpan: number) => Readonly<Record<string, unknown>> | null | undefined
): WordTableCommandResult<PMNode> {
  const map = createWordTableMap(table);
  const byRow = new Map<number, Map<number, Readonly<Record<string, unknown>> | null>>();
  for (const cell of map.explicitCells) {
    const width = cellWidth(cell.range.startColumn, cell.gridSpan);
    if (width === undefined) continue;
    const values = byRow.get(cell.rowIndex) ?? new Map<number, Readonly<Record<string, unknown>> | null>();
    values.set(cell.cellIndex, width);
    byRow.set(cell.rowIndex, values);
  }
  const rows = table.children.map((row, rowIndex) => {
    const values = byRow.get(rowIndex);
    return values === undefined ? row : cloneRowWithAttrs(row, {}, row.children.map((cell, index) => {
      const width = values.get(index);
      return width === undefined ? cell : cloneCellWithAttrs(cell, { width });
    }));
  });
  const result = cloneTableWithRows(table, tableAttrs, rows);
  return wordTableCommandSuccess(result.eq(table) ? table : result);
}
