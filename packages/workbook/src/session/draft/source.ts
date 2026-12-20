import type { WorkbookRange } from "../../model/types";
import { readDraftConditionalMatches, readDraftConditionalThreshold } from "../calculation/colors";
import { openWorkbookPublication } from "../publication/runtime";
import type { WorkbookDraftSource, WorkbookSessionOptions } from "../types";
import type { WorkbookCommentActor } from "../../comments/types";
import type { WorkbookDraftSourceRestrictions } from "./types";

/**
 * Exposes the current committed state to a planner that will stage its own sparse overlay.
 * @param workbook - Live published workbook.
 * @param options - Optional worksheet restriction and trusted picture layout metric.
 * @param restrictions - Retained layout restrictions keyed by original worksheet identity.
 * @param assertWrite - Authorizes the final exact ranges.
 * @param commentActor - Trusted identity for edits to discussions.
 * @returns Draft ports that follow the latest canonical stores after history restoration.
 */
export function createWorkbookDraftSource(
  workbook: Awaited<ReturnType<typeof openWorkbookPublication>>,
  options: Pick<WorkbookSessionOptions, "worksheetRestriction" | "drawingDigitWidth">,
  restrictions: WorkbookDraftSourceRestrictions,
  assertWrite: (ranges: readonly WorkbookRange[]) => void,
  commentActor: () => WorkbookCommentActor | null
): WorkbookDraftSource {
  const { calculation } = workbook;
  const { axisRestrictions, cellShiftRestrictions, sortRestrictions, freezeRestrictions, printLayoutRestrictions } = restrictions;

  return {
    definedNames: workbook.definedNames, hyperlinkAddresses: workbook.hyperlinkAddresses,
    calculationSettings: workbook.calculationSettings, externalLinks: workbook.externalLinks,
    calculationPending: () => workbook.formulaPendingRevision() !== undefined,
    dateSystem: workbook.dateSystem,
    imageAsset: workbook.imageAsset,
    readHyperlink: workbook.hyperlink,
    drawingDigitWidth: options.drawingDigitWidth,
    ...(options.worksheetRestriction && { worksheetRestriction: options.worksheetRestriction }),
    axisRestriction: sheetId => axisRestrictions.get(sheetId),
    cellShiftRestriction: sheetId => cellShiftRestrictions.get(sheetId),
    sortRestriction: sheetId => sortRestrictions.get(sheetId),
    freezeRestriction: sheetId => freezeRestrictions.get(sheetId),
    printLayoutRestriction: sheetId => printLayoutRestrictions.get(sheetId),
    worksheetList: () => workbook.store.worksheetList(), hasWorksheetId: workbook.hasWorksheetId,
    sheetName: id => workbook.store.sheetName(id), read: address => workbook.store.get(address), readFormat: address => workbook.formats.get(address),
    inputsInRange: range => workbook.store.inputsInRange(range),
    result: calculation.read,
    formatResult: calculation.formatResult,
    roundDisplayedNumber: calculation.roundDisplayedNumber,
    formulaSpillAt: workbook.formulaSpillAt,
    formulaSpills: workbook.formulaSpills,
    dataValidations: workbook.dataValidations,
    checkboxRanges: workbook.checkboxRanges,
    conditionalFormats: workbook.conditionalFormats,
    conditionalMatches: (sheetId, rule) => readDraftConditionalMatches(workbook, sheetId, rule),
    conditionalThreshold: (sheetId, rule, formula) => readDraftConditionalThreshold(workbook, sheetId, rule, formula),
    autoFilter: id => workbook.store.autoFilter(id),
    sorts: id => workbook.store.sorts(id),
    worksheetView: id => workbook.store.worksheetView(id),
    worksheetDimensions: id => workbook.store.worksheetDimensions(id),
    charts: workbook.charts, mergeIndex: workbook.mergeIndex,
    pictures: workbook.pictures, shapes: workbook.shapes, hasDrawingId: workbook.hasDrawingId,
    pivotTables: workbook.pivotTables, tableMergeRecipes: workbook.tableMergeRecipes,
    structuredTables: workbook.structuredTables,
    commentThreads: workbook.commentThreads, commentActor,
    snapshot: workbook.checkpoint, appearance: workbook.appearance, authorize: assertWrite,
    translate: calculation.translate, rewriteAxisReferences: calculation.rewriteAxisReferences,
    rewriteAxisMoveReferences: calculation.rewriteAxisMoveReferences,
    rewriteCellShiftReferences: calculation.rewriteCellShiftReferences,
    rewriteCellMoveReferences: calculation.rewriteCellMoveReferences,
    rewriteWorksheetReferences: calculation.rewriteWorksheetReferences
  };
}
