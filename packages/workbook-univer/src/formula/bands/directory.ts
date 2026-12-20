import { createWorkbookRowInputValidator, type WorkbookCalculationSource, type WorkbookCell } from "@quirekit/workbook";
import type { CalculationSheet } from "./types";

/** @param source - Canonical inputs borrowed for this opening or an isolated snapshot.
 * @returns Validated scalar inputs grouped by original row, and the same rule for subsequent edits. */
export async function indexCalculationRows(source: WorkbookCalculationSource) {
  const validate = createWorkbookRowInputValidator(source);
  const sheets = new Map<string, CalculationSheet>();
  const rows = new Set<number>();
  let total = 0;
  // A later hidden worksheet can invalidate a cross-sheet dependency. Do not solve any row during this pass.
  for (const { id, name } of source.sheets) {
    const target: CalculationSheet = { id, name, rows: new Map(), results: new Map() };
    sheets.set(id, target);
    /** @param row - Original row. @param column - Original column. @param input - One authored scalar or expression. */
    function collect(row: number, column: number, input: WorkbookCell): void {
      validate(row, input);
      let entries = target.rows.get(row);
      if (!entries) target.rows.set(row, entries = []);
      entries.push({ row, column, input: Object.isFrozen(input) ? input : Object.freeze({ ...input }) });
      if (input.kind === "formula") { rows.add(row); total++; }
    }
    if (source.visitInputsInBatches) await source.visitInputsInBatches(id, collect);
    else source.visitInputs(id, collect);
  }
  return { sheets, rows, total, validate };
}
