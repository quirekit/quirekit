import { workbookAxisCommands } from "../commands/axis";
import { workbookChartCommands } from "../commands/drawing/chart";
import { workbookFilterCommands } from "../commands/filters";
import { workbookValidationCommands } from "../commands/validation";
import { workbookWorksheetCommands } from "../commands/worksheets";
import { workbookDefinedNameCommands } from "../formula/names/commands";
import { workbookCommentCommands } from "../comments/commands";
import type { WorkbookCommandScope, WorkbookCommandTarget } from "../commands/types";
import { WorkbookError } from "../model/error";
import { validateWorkbookRange, workbookRangeSize, workbookTransactionCellLimit, workbookTransactionCommandLimit } from "../model/range";
import type { WorkbookEdit } from "./types";

/** @param name - Described workbook operation. @returns Whether the operation may move existing inputs. */
export function isWorkbookRelocationCommand(name: string): boolean {
  return name === "convertStructuredTableToRange" || Object.hasOwn(workbookAxisCommands, name)
    || name !== "setWorksheetTabColor" && Object.hasOwn(workbookWorksheetCommands, name);
}

/** @param calls - Commands in workbook order. @param commandScope - Installed command scope by name.
 * @returns Validated targets in input order.
 * Metadata and structure operations are bounded by their own work instead of by the area of their target. */
export function workbookDraftTargets(calls: WorkbookEdit["commands"],
  commandScope: (name: string) => WorkbookCommandScope | undefined): readonly WorkbookCommandTarget[] {
  if (calls.length === 0 || calls.length > workbookTransactionCommandLimit) {
    throw new WorkbookError("resource-limit", `Provide between 1 and ${workbookTransactionCommandLimit} workbook commands.`);
  }
  let addressedCells = 0;
  const targets = calls.map(({ name, target, params }) => {
    const scope = commandScope(name);
    if (!scope) throw new WorkbookError("command-unavailable", `Command ${name} is unavailable. Check the workbook command catalog.`);
    if (target === "workbook") {
      if (scope !== "workbook") throw new WorkbookError("invalid-input", `Command ${name} requires a worksheet range.`);
      return target;
    }
    validateWorkbookRange(target);
    if (scope === "workbook") return Object.freeze({ ...target });
    const checkbox = params as { enabled?: boolean; initializeBlank?: boolean | "usedRows" } | null | undefined;
    const sparseCheckbox = name === "setCellCheckboxes" && !(checkbox?.enabled === true && checkbox.initializeBlank === true);
    if (!isWorkbookRelocationCommand(name) && !Object.hasOwn(workbookFilterCommands, name)
      && !Object.hasOwn(workbookChartCommands, name) && !Object.hasOwn(workbookValidationCommands, name) && !Object.hasOwn(workbookDefinedNameCommands, name)
      && !Object.hasOwn(workbookCommentCommands, name) && !sparseCheckbox && name !== "setWorksheetView" && name !== "setWorksheetTabColor"
      && name !== "setWorksheetBackground" && name !== "setWorksheetPrintLayout" && name !== "setWorksheetDimension" && name !== "replaceMatchingCells") {
      if (name === "pasteCells") {
        const matrix = params as { rowOffsets?: unknown; columnOffsets?: unknown; expandTable?: unknown } | undefined;
        const rows = Array.isArray(matrix?.rowOffsets) ? matrix.rowOffsets.length : target.endRow - target.startRow + 1;
        const columns = Array.isArray(matrix?.columnOffsets) ? matrix.columnOffsets.length : target.endColumn - target.startColumn + 1;
        // An append consumes the complete table width. Reject sparse columns before allocating a table overlay.
        if (matrix?.expandTable && matrix.columnOffsets) throw new WorkbookError("invalid-input", "Paste contiguous columns to expand a table.");
        addressedCells += rows * columns;
      } else addressedCells += workbookRangeSize(target);
    }
    return Object.freeze({ ...target });
  });
  if (addressedCells > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", `A workbook edit may address at most ${workbookTransactionCellLimit} cells.`);
  }
  return Object.freeze(targets);
}
