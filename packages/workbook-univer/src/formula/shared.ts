import { parseWorkbookRange, workbookRows } from "@quirekit/workbook";
import type { ICellData, IObjectMatrixPrimitiveType } from "@univerjs/core";
import { LexerTreeBuilder, sequenceNodeType } from "@univerjs/engine-formula";

/** One contiguous run of formulas in a native sheet column. */
interface SharedFormulaRun {
  /** Cell carrying the complete formula for the run. */
  readonly anchor: ICellData;
  /** Exact native expression at the anchor. */
  readonly formula: string;
  /** Row of the anchor. */
  readonly firstRow: number;
  /** Last row using the anchor expression. */
  lastRow: number;
  /** Largest row offset that keeps the shared expression's references inside the worksheet. */
  maximumOffset?: number;
}

// Editing an anchor can rebind its remaining members. Limit the size of that update.
const sharedFormulaRows = 256;
const singleCellReference = /^\$?[A-Z]{1,3}(\$?)[1-9]\d{0,6}$/iu;
const arithmeticSyntax = /^[\s()+*/^%\-]+$/u;

/** @param lexer - Univer's formula lexer. @param formula - Proposed anchor expression.
 * @returns Safe positive row translations for scalar arithmetic, or zero when the formula requires its own context. */
function maximumSharedOffset(lexer: LexerTreeBuilder, formula: string): number {
  let offset = sharedFormulaRows - 1;
  let hasCellReference = false;
  for (const token of lexer.sequenceNodesBuilder(formula) ?? []) {
    if (typeof token === "string") {
      if (!arithmeticSyntax.test(token)) return 0;
      continue;
    }
    if (token.nodeType === sequenceNodeType.NUMBER) continue;
    const reference = token.nodeType === sequenceNodeType.REFERENCE && singleCellReference.exec(token.token);
    if (!reference) return 0;
    try {
      const { startRow } = parseWorkbookRange("", token.token);
      if (!reference[1]) offset = Math.min(offset, workbookRows - 1 - startRow);
    } catch {
      // An address outside the grid can name a workbook value instead of referencing a cell.
      return 0;
    }
    hasCellReference = true;
  }
  return hasCellReference ? offset : 0;
}

/**
 * Lets Univer reuse the anchor's parsed expression for exact scalar fill sequences.
 * @param cells - Detached calculation cells in one worksheet. Authored inputs retain their complete formula text.
 * @param excluded - Cells with results supplied by a different calculation authority.
 * @returns Authenticated anchor expressions eligible for shared parsing.
 */
export function shareUniverFilledFormulas(cells: IObjectMatrixPrimitiveType<ICellData>, excluded?: (row: number, column: number) => boolean): ReadonlySet<string> {
  const anchors = new Set<string>();
  const runs = new Map<string, SharedFormulaRun>();
  const lexer = new LexerTreeBuilder();
  try {
    // Numeric row keys enumerate in sheet order, even when the source cells were unsorted.
    for (const rowKey in cells) {
      const row = Number(rowKey);
      const columns = cells[row];
      for (const columnKey in columns) {
        const column = Number(columnKey);
        const cell = columns[column];
        if (!cell?.f || excluded?.(row, column)) continue;
        const run = runs.get(columnKey);
        if (run && row === run.lastRow + 1
          && row - run.firstRow <= (run.maximumOffset ??= maximumSharedOffset(lexer, run.formula))
          && lexer.moveFormulaRefOffset(run.formula, 0, row - run.firstRow) === cell.f) {
          const id = run.anchor.si ??= `column-${columnKey}-row-${run.firstRow}`;
          anchors.add(run.formula);
          cell.si = id;
          cell.f = null;
          run.lastRow = row;
        } else {
          runs.set(columnKey, { anchor: cell, formula: cell.f, firstRow: row, lastRow: row });
        }
      }
    }
  } finally { lexer.dispose(); }
  return anchors;
}
