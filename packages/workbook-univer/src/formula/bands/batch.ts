import { WorkbookError, type WorkbookCellResult, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "../../calculation";

/** Upper bounds include every referenced sheet and all authored values at the target rows. */
export const maximumBatchCells = 6144;
export const maximumBatchFormulas = 3072;

/** @param batch - Complete independent rows in their original workbook coordinates.
 * @returns Native results in worksheet, then input order. No dependency graphs escape the batch. */
export async function calculateUniverRowBatch(batch: WorkbookSnapshot): Promise<WorkbookCellResult[]> {
  let inputs = 0, formulas = 0;
  for (const sheet of batch.sheets) {
    inputs += sheet.cells.length;
    for (const cell of sheet.cells) if (cell.input.kind === "formula") formulas++;
  }
  if (inputs > maximumBatchCells || formulas > maximumBatchFormulas) throw new WorkbookError("resource-limit", "单行数据过多，无法分批计算。");
  const active = await openUniverWorkbookCalculation(batch);
  try {
    if (active.spills?.().length) throw new WorkbookError("calculation-failed", "大表分批计算无法保留溢出结果。");
    const results: WorkbookCellResult[] = [];
    for (const { id, cells } of batch.sheets) for (const { row, column, input } of cells) {
      if (input.kind === "formula") results.push(active.read({ sheetId: id, row, column }));
    }
    return results;
  } finally { active.close(); }
}
