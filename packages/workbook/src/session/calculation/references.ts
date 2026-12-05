import { WorkbookError } from "../../model/error";
import { rewriteWorkbookTableLaneFormula } from "../../formula/tables/syntax";
import type { WorkbookAxisFormulaEdit, WorkbookAxisMoveFormulaEdit, WorkbookCellMoveFormulaEdit, WorkbookCellShiftFormulaEdit, WorkbookWorksheetFormulaChange } from "../../structure/types";
import type { WorkbookCalculation } from "../../model/types";

/**
 * Binds reference relocation to whichever calculation adapter owns the current projection.
 * @param current - Reads the canonical calculator at the time of the edit.
 * @returns Reference rewrite operations for row, column, cell and sheet edits.
 */
export function createWorkbookReferenceRewriter(current: () => WorkbookCalculation | undefined) {
  return {
    /** @param edit - Formula and changed axis. @returns Formula after relocation of its explicit references. */
    rewriteAxisReferences(edit: WorkbookAxisFormulaEdit): string {
      const projection = current();
      if (!projection?.rewriteAxisReferences) {
        throw new WorkbookError("calculation-unavailable", "This workbook's formula engine cannot update references for a structural edit.");
      }
      return projection.rewriteAxisReferences(edit);
    },
    /** @param edit - Formula and the source and destination bands. @returns Authored formula at the new revision. */
    rewriteAxisMoveReferences(edit: WorkbookAxisMoveFormulaEdit): string {
      const projection = current();
      if (!projection?.rewriteAxisMoveReferences) {
        throw new WorkbookError("calculation-unavailable", "当前计算引擎无法在移动整行或整列时更新公式引用。");
      }
      return projection.rewriteAxisMoveReferences(edit);
    },
    /** @param edit - Formula and shifted worksheet lanes. @returns Revised authored formula. */
    rewriteCellShiftReferences(edit: WorkbookCellShiftFormulaEdit): string {
      const projection = current();
      if (!projection?.rewriteCellShiftReferences) {
        throw new WorkbookError("command-unavailable", "This workbook needs a calculation host that can relocate formula references during a cell shift.");
      }
      return projection.rewriteCellShiftReferences(edit);
    },
    /** @param edit - Exact cell block movement. @returns Formula preserving the referenced cells. */
    rewriteCellMoveReferences(edit: WorkbookCellMoveFormulaEdit): string {
      const projection = current();
      if (!projection?.rewriteCellMoveReferences) {
        throw new WorkbookError("calculation-unavailable", "当前计算引擎无法在剪切粘贴时更新公式引用。");
      }
      return projection.rewriteCellMoveReferences(edit);
    },
    /** @param formula - Original authored formula. @param edit - Directory change.
     * @returns Formula at the new worksheet directory. */
    rewriteWorksheetReferences(formula: string, edit: WorkbookWorksheetFormulaChange): string {
      const projection = current();
      if (!projection?.rewriteWorksheetReferences) {
        throw new WorkbookError("calculation-unavailable", "This workbook's formula engine cannot validate references for a worksheet directory edit.");
      }
      return rewriteWorkbookTableLaneFormula(formula, input => projection.rewriteWorksheetReferences!(input, edit));
    },
  };
}
