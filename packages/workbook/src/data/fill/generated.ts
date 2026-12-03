import type { WorkbookCommandCall } from "../../commands/types";
import { WorkbookError } from "../../model/error";
import { validateWorkbookAddress, workbookColumns, workbookRangeContains, workbookTransactionCommandLimit } from "../../model/range";
import type { WorkbookAddress, WorkbookRange } from "../../model/types";
import type { WorkbookFillValue } from "./types";

/** @param destination - Verified original write band. @param values - Literal values the editor reviewed.
 * @param occupied - Reads the original contents, including links and spills.
 * @returns Existing native cell writes, confined to the original empty positions. */
export function workbookGeneratedFillCommands(destination: WorkbookRange, values: readonly WorkbookFillValue[],
  occupied: (address: WorkbookAddress) => boolean): readonly WorkbookCommandCall<WorkbookRange>[] {
  if (!Array.isArray(values) || !values.length || values.length > workbookTransactionCommandLimit) {
    throw new WorkbookError("resource-limit", `每次 AI 填充最多可保留 ${workbookTransactionCommandLimit} 格结果。`);
  }
  const seen = new Set<number>();
  return values.map(({ row, column, value }) => {
    const { sheetId } = destination;
    const address = { sheetId, row, column };
    validateWorkbookAddress(address);
    const target = { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
    const index = row * workbookColumns + column;
    if (seen.has(index) || !workbookRangeContains(destination, target) || occupied(address)) {
      throw new WorkbookError("permission-denied", "AI 填充只能写入拖出范围内原有的空格，每格只能写入一次。");
    }
    seen.add(index);
    return { name: "setCells", target, params: { cells: [[{ kind: "value", value }]] } };
  });
}
