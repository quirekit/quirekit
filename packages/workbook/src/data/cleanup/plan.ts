import { Check } from "typebox/value";
import { WorkbookError } from "../../model/error";
import { validateWorkbookRange, workbookRangeSize, workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import { planWorkbookFormulaValues, planWorkbookRemoveSpaces } from "./cell-values";
import { planWorkbookDeduplication, planWorkbookDuplicateHighlight } from "./duplicates";
import { planWorkbookCitizenIdExtraction, planWorkbookNumberAudit } from "./identity/plan";
import { planWorkbookNumberConversion } from "./numbers";
import { planWorkbookPatternFill } from "./pattern-fill/plan";
import type { WorkbookPatternFillBands } from "./pattern-fill/types";
import { workbookCleanupActionSchema } from "./schema";
import { planWorkbookSplit } from "./split";
import type { WorkbookCleanupPlan, WorkbookCleanupReader, WorkbookDataCleanupAction } from "./types";

/** @param range - Input region. @param action - Requested cleanup semantics. @param reader - Workbook at a known revision.
 * @param bands - Optional original samples and destinations from a completed drag.
 * @returns Preview and detached write plan from the same typed worksheet inputs. */
export function planWorkbookDataCleanup(range: WorkbookRange, action: WorkbookDataCleanupAction, reader: WorkbookCleanupReader,
  bands?: WorkbookPatternFillBands): WorkbookCleanupPlan {
  validateWorkbookRange(range);
  if (workbookRangeSize(range) > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", `Choose a source range with at most ${workbookTransactionCellLimit} cells.`);
  }
  if (!Check(workbookCleanupActionSchema, action)) throw new WorkbookError("invalid-input", "Data cleanup options do not match the command schema.");
  reader.sheetName(range.sheetId);
  switch (action.kind) {
    case "deduplicateRows": return planWorkbookDeduplication(range, action.options, reader);
    case "highlightDuplicateRows": return planWorkbookDuplicateHighlight(range, action.options, reader);
    case "convertTextToNumbers": return planWorkbookNumberConversion(range, action.options, reader);
    case "removeCellSpaces": return planWorkbookRemoveSpaces(range, reader);
    case "convertFormulasToValues": return planWorkbookFormulaValues(range, reader);
    case "highlightInvalidMobileNumbers":
    case "highlightInvalidCitizenIds": return planWorkbookNumberAudit(range, action.kind, reader);
    case "extractCitizenIdInfo": return planWorkbookCitizenIdExtraction(range, action.options, reader);
    case "splitTextToColumns": return planWorkbookSplit(range, action.options, reader);
    case "fillFromExamples": return planWorkbookPatternFill(range, action.options, reader, bands);
  }
}
