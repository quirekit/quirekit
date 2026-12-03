import type { WorkbookRange } from "../../model/types";
import type { WorkbookSheetAppearance } from "../../presentation/types";
import { workbookRangeAxisSpan } from "../move";
import type { WorkbookAxisCopyLayout, WorkbookAxisSplice } from "../types";

/** @param source - Retained source appearance before insertion. @param range - Whole copied row or column band.
 * @param splice - Insertion opening its destination. @returns Native records detached from later source edits. */
export function captureWorkbookAxisCopyLayout(source: WorkbookSheetAppearance | undefined, range: WorkbookRange,
  splice: WorkbookAxisSplice): WorkbookAxisCopyLayout | undefined {
  if (!source) return;
  const row = splice.axis === "row";
  const { first, last } = workbookRangeAxisSpan(range, splice.axis);
  const delta = splice.index - first;
  /** @param index - Position in the source axis. @returns Whether it belongs to the copied band. */
  const within = (index: number) => index >= first && index <= last;
  const cells: WorkbookAxisCopyLayout["cells"][number][] = [];
  for (const [rowKey, entries] of Object.entries(source.cellStyles)) {
    const sourceRow = Number(rowKey);
    if (row && !within(sourceRow)) continue;
    for (const [columnKey, style] of Object.entries(entries)) {
      const sourceColumn = Number(columnKey);
      if (row || within(sourceColumn)) cells.push({ row: sourceRow + (row ? delta : 0), column: sourceColumn + (row ? 0 : delta), style });
    }
  }
  const rows = row ? [...source.rows].flatMap(([index, appearance]) => within(index) ? [{ index: index + delta, appearance }] : []) : [];
  const columns = row ? [] : source.columns.flatMap(column => column.first <= last && column.last >= first ? [{
    ...column, first: Math.max(column.first, first) + delta, last: Math.min(column.last, last) + delta
  }] : []);
  if (cells.length || rows.length || columns.length) return { cells, ...(rows.length && { rows }), ...(columns.length && { columns }) };
}

/** @param target - Retained destination layout after its normal insertion. @param copied - Native records in the new gap.
 * @returns Retained layout at the same revision as the authored cell and dimension copies. */
export function installWorkbookAxisCopyLayout(target: WorkbookSheetAppearance | undefined, copied: WorkbookAxisCopyLayout): WorkbookSheetAppearance {
  const rows = new Map(target?.rows);
  for (const { index, appearance } of copied.rows ?? []) rows.set(index, appearance);
  const columns = [...target?.columns ?? [], ...copied.columns ?? []];
  const cellStyles = { ...target?.cellStyles };
  const added = new Map<number, Record<number, number>>();
  for (const { row, column, style } of copied.cells) {
    let cells = added.get(row);
    if (!cells) {
      cells = { ...cellStyles[row] };
      added.set(row, cells);
      cellStyles[row] = cells;
    }
    cells[column] = style;
  }
  return { ...target, showGridlines: target?.showGridlines ?? true, merges: target?.merges ?? [], rows, columns, cellStyles };
}
