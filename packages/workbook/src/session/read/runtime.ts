import { createWorkbookFormulaTrace } from "../../formula/trace";
import type { openWorkbookPublication } from "../publication/runtime";
import { createWorkbookCellQueries } from "./cells";
import { createWorkbookReadContext } from "./context";
import { createWorkbookDataQueries } from "./data";
import { createWorkbookFilteringQueries } from "./filters";
import { previewWorkbookRowSort } from "./sort";
import { createWorkbookMetadataQueries } from "./metadata";
import type { WorkbookSessionReadQueries } from "./types";

/**
 * @param workbook - Published authority for each read.
 * @param assertOpen - Rejects queries after the session closes.
 * @param sortRestriction - Retained source restriction on partial worksheet row movement.
 * @returns Live workbook queries bound to the current revision.
 */
export function createWorkbookSessionReader(
  workbook: Awaited<ReturnType<typeof openWorkbookPublication>>,
  assertOpen: () => void,
  sortRestriction: (sheetId: string) => string | undefined
): WorkbookSessionReadQueries {
  const context = createWorkbookReadContext(workbook, assertOpen);
  return {
    readAxisDimension: context.readAxisDimension,
    previewRowSort: (range, options, rows) => previewWorkbookRowSort(context, range, options, rows),
    traceFormula: createWorkbookFormulaTrace(workbook, assertOpen),
    ...createWorkbookMetadataQueries(context),
    ...createWorkbookDataQueries(context, sortRestriction),
    ...createWorkbookFilteringQueries(context),
    ...createWorkbookCellQueries(context)
  };
}
