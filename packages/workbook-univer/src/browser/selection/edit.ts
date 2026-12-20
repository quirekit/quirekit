import { workbookSparseCellEdit, workbookTransactionCellLimit, workbookTransactionCommandLimit,
  type WorkbookAxisSpan, type WorkbookCommandCall, type WorkbookSession } from "@quirekit/workbook";
import type { WorkbookGridSelection } from "../types";
import { gridSelectionEditAreas } from "./areas";

/** @param spans - Selected axis intervals. @returns The number of physical positions inside them. */
function size(spans: readonly WorkbookAxisSpan[]): number {
  return spans.reduce((sum, span) => sum + span.last - span.first + 1, 0);
}

/** @param spans - Disjoint ranges within the edit limit. @returns Exact row or column coordinates for sparse writes. */
function positions(spans: readonly WorkbookAxisSpan[]): number[] {
  const result: number[] = [];
  for (const { first, last } of spans) for (let index = first; index <= last; index++) result.push(index);
  return result;
}

/** @param workbook - Current layout authority. @param selection - Selection in physical worksheet coordinates.
 * @param filter - Effective shared or personal filter, in the same coordinates.
 * @returns Visible area bounds and a builder for one atomic edit, avoiding the product of hidden row and column gaps. */
export function captureGridVisibleSelection(workbook: WorkbookSession, selection: Pick<WorkbookGridSelection, "range" | "ranges">,
  filter: readonly number[]) {
  let count = 0;
  const areas = gridSelectionEditAreas(selection, []).flatMap(range => {
    const { rows, columns } = workbook.visibleCellBands(range, filter);
    if (!rows.length || !columns.length) return [];
    count += size(rows) * size(columns);
    if (count > workbookTransactionCellLimit) throw new Error("请选择不超过 10 万个可见单元格。");
    const target = { sheetId: range.sheetId, startRow: rows[0]!.first, endRow: rows.at(-1)!.last,
      startColumn: columns[0]!.first, endColumn: columns.at(-1)!.last };
    return [{ target, rows, columns }];
  });

  return {
    visibleCount: count,
    ranges: areas.map(area => area.target),
    /** @param edit - One action for the whole selection. @returns Only commands for the captured visible cells. */
    commands(edit: Pick<WorkbookCommandCall, "name" | "params">): WorkbookCommandCall[] {
      const commands: WorkbookCommandCall[] = [];
      for (const { target, rows, columns } of areas) {
        if (rows.length === 1 && columns.length === 1) {
          commands.push({ ...edit, target });
        } else if (edit.name === "clearCells" || edit.name === "setCellFormat") {
          commands.push(workbookSparseCellEdit(target.sheetId, positions(rows), positions(columns), edit));
        } else {
          // Operations with rectangular geometry must fit as a whole before any command reaches the workbook.
          if (commands.length + rows.length * columns.length > workbookTransactionCommandLimit) {
            throw new Error("选中的区域过多，请缩小选区后重试。");
          }
          for (const row of rows) for (const column of columns) {
            commands.push({ ...edit, target: { sheetId: target.sheetId, startRow: row.first, endRow: row.last,
              startColumn: column.first, endColumn: column.last } });
          }
        }
      }
      if (commands.length > workbookTransactionCommandLimit) throw new Error("选中的区域过多，请缩小选区后重试。");
      return commands;
    }
  };
}
