import { LexerTreeBuilder } from "@univerjs/engine-formula";
import { sameWorkbookCell, workbookRangeSize, workbookTransactionCellLimit, workbookTransactionCommandLimit,
  type WorkbookAddress, type WorkbookCell, type WorkbookCommandCall, type WorkbookRange, type WorkbookSession } from "@quirekit/workbook";
import { translateUniverFormula } from "../../references/lexer";
import { gridClipboardLimit } from "../clipboard/payload";
import { gridSelectionEditAreas, isGridActiveArea } from "../selection/areas";
import type { WorkbookGridSelection } from "../types";

const changed = "编辑位置或可见行已变化，请重新选择要录入的区域。";
const tooLarge = "批量录入范围过大，请缩小选区后重试。";

/** @param anchor - Address that owns the draft. @param selected - Current canonical selection.
 * @returns Whether the same cell still owns the selection. */
function anchored(anchor: WorkbookAddress, selected: WorkbookGridSelection | null): selected is WorkbookGridSelection {
  return selected?.cell.sheetId === anchor.sheetId && selected.cell.row === anchor.row && selected.cell.column === anchor.column;
}

/** @param original - Areas at edit start. @param current - Areas that would receive the input.
 * @returns Whether both lists still resolve to the same physical positions. */
function sameAreas(original: WorkbookGridSelection, current: WorkbookGridSelection): boolean {
  const left = original.ranges ?? [original.range], right = current.ranges ?? [current.range];
  return original.axis === current.axis && left.length === right.length && left.every((range, i) => isGridActiveArea({ range }, right[i]!));
}

/** @param workbook - Workbook being edited. @param anchor - Visible source of the typed entry.
 * @param area - Disjoint physical area. @param filter - Rows excluded by the current view.
 * @param at - Entry translated from the active cell to each visible destination.
 * @param batch - Commands to publish atomically. */
function appendVisible(workbook: WorkbookSession, anchor: WorkbookAddress, area: WorkbookRange, filter: readonly number[],
  at: (row: number, column: number) => WorkbookCell | null, batch: WorkbookCommandCall[]): void {
  const { sheetId } = area;
  // The visible anchor lets us test row and column hiding independently, including manually collapsed outlines.
  const rows: number[] = [];
  for (let row = area.startRow; row <= area.endRow; row++) {
    if (!workbook.isCellHidden({ ...anchor, row }, filter)) rows.push(row);
  }
  if (!rows.length) return;
  const startRow = rows[0]!, endRow = rows.at(-1)!;
  const sparse = rows.length !== endRow - startRow + 1;
  let index = area.startColumn;
  while (index <= area.endColumn) {
    if (workbook.isCellHidden({ ...anchor, column: index }, filter)) { index++; continue; }
    const startColumn = index;
    do { index++; } while (index <= area.endColumn && !workbook.isCellHidden({ ...anchor, column: index }, filter));
    if (batch.length >= workbookTransactionCommandLimit) throw new Error(tooLarge);
    const target = { sheetId, startRow, endRow, startColumn, endColumn: index - 1 };
    const cells = rows.map(row => Array.from({ length: index - startColumn }, (_, offset) => at(row, startColumn + offset)));
    // A filtered region may have thousands of gaps. Use exact row offsets so hidden cells need no write permission.
    batch.push(sparse ? { name: "pasteCells", target, params: { cells, rowOffsets: rows.map(row => row - startRow) } }
      : { name: "setCells", target, params: { cells, expandTable: true } });
  }
}

/** @param workbook - Canonical workbench session. @param anchor - Cell where editing started.
 * @param read - Live selection in physical sheet coordinates. @param filtered - Current physical filter mask.
 * @returns A planner for confirming a draft across its original visible selection. */
export function captureGridSelectionEntry(workbook: WorkbookSession, anchor: WorkbookAddress,
  read: () => WorkbookGridSelection | null, filtered: () => readonly number[]) {
  const selected = read(), revision = workbook.revision, hidden = filtered();

  /** @param input - Parsed active entry with literal text and rich runs intact.
   * @returns One bounded batch, leaving unrelated cells and existing per-cell formats alone. */
  return (input: WorkbookCell | null): WorkbookCommandCall[] => {
    if (!workbook.isOpen() || !workbook.isEditable() || revision !== workbook.revision) throw new Error(changed);
    const current = read(), rows = filtered();
    if (!anchored(anchor, selected) || !anchored(anchor, current) || !sameAreas(selected, current)
      || rows !== hidden && (rows.length !== hidden.length || rows.some((row, i) => row !== hidden[i]))
      || workbook.isCellHidden(anchor, rows)) throw new Error(changed);
    if (selected.axis) throw new Error("请选中要录入的单元格，避免覆盖整行或整列。");
    const areas = gridSelectionEditAreas(selected, []);
    const count = areas.reduce((sum, area) => sum + workbookRangeSize(area), 0);
    if (count > workbookTransactionCellLimit || count * JSON.stringify(input).length > gridClipboardLimit) throw new Error(tooLarge);
    const { sheetId, row, column } = anchor;
    const containing = areas.find(area => area.sheetId === sheetId && area.startRow <= row && area.endRow >= row
      && area.startColumn <= column && area.endColumn >= column);
    if (!containing || areas.some(area => area.sheetId !== sheetId)) throw new Error(changed);
    const single = areas.length === 1 && (count === 1 || workbook.mergedRanges(sheetId, containing).some(merge => isGridActiveArea(selected, merge)));
    if (single) {
      if (sameWorkbookCell(workbook.readCell(anchor).input, input)) return [];
      return [{ name: "setCells", target: { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column },
        params: { cells: [[input]], expandTable: true } }];
    }
    if (areas.some(area => workbook.mergedRanges(sheetId, area).length)) throw new Error("批量录入时请避开合并单元格。");
    const batch: WorkbookCommandCall[] = [];
    let lexer: LexerTreeBuilder | undefined;
    try {
      for (const area of areas) appendVisible(workbook, anchor, area, rows, (y, x) => {
        if (input?.kind !== "formula") return input;
        const formula = y === row && x === column ? input.formula
          : translateUniverFormula(lexer ??= new LexerTreeBuilder(), input.formula, y - row, x - column);
        return { kind: "formula", formula };
      }, batch);
    } finally { lexer?.dispose(); }
    return batch;
  };
}
