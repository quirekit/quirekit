import { workbookCleanupWriteScopes } from "../../../data/cleanup/scopes";
import { planWorkbookDataCleanup } from "../../../data/cleanup/plan";
import type { WorkbookCleanupReader, WorkbookDataCleanupAction, WorkbookDataCleanupEffect } from "../../../data/cleanup/types";
import { copyWorkbookCell, sameWorkbookCell } from "../../../model/cell";
import { WorkbookError } from "../../../model/error";
import type { WorkbookRange } from "../../../model/types";
import { patchWorkbookCellFormat } from "../../../presentation/format";
import type { createWorkbookOverlay } from "../../overlay";
import type { WorkbookDraftSource } from "../../types";
import { reorderWorkbookDraftCells } from "../reorder";
import { draftDataResult } from "../../calculation/draft-result";
import type { createWorkbookMergeDraft } from "../merge/draft";

/** @param overlay - Draft containing earlier commands. @param source - Session calculation and access ports.
 * @param target - Source region for this cleanup. @param action - Requested changes.
 * @param manuallyHidden - Manual visibility in the draft. @param filter - Active filters at this step.
 * @param inputsChanged - Whether earlier changes make committed formulas stale.
 * @param merges - Current merge geometry.
 * @param background - Effective background before the operation.
 * @param insertColumn - Applies the native whole-column insertion into the same draft.
 * @returns Prepared cleanup applying the same interpretation as the read-only preview. */
export function applyWorkbookCleanup(
  overlay: ReturnType<typeof createWorkbookOverlay>, source: WorkbookDraftSource, target: WorkbookRange, action: WorkbookDataCleanupAction,
  manuallyHidden: (row: number) => boolean, filter: readonly number[], inputsChanged: boolean,
  merges: Pick<ReturnType<typeof createWorkbookMergeDraft>, "intersects" | "covered" | "overlapping">,
  background: WorkbookCleanupReader["background"], insertColumn: (output: WorkbookRange) => void
) {
  const exampleFill = action.kind === "fillFromExamples";
  const formulaValues = action.kind === "convertFormulasToValues";
  const cellContents = formulaValues || action.kind === "removeCellSpaces";
  const highlightRows = action.kind === "highlightDuplicateRows";
  const marks = highlightRows || action.kind === "highlightInvalidMobileNumbers" || action.kind === "highlightInvalidCitizenIds";
  const extract = action.kind === "extractCitizenIdInfo";
  if (formulaValues && inputsChanged) {
    throw new WorkbookError("calculation-unavailable", "Calculate the preceding edits before converting formulas to values, then preview again.");
  }
  const hidden = (action.kind === "deduplicateRows" || exampleFill || highlightRows) && !action.options.includeHidden ? new Set(filter) : undefined;
  const plan = planWorkbookDataCleanup(target, action, {
    dateSystem: source.dateSystem, sheetName: overlay.sheetName,
    intersectsMerge: merges.intersects, covered: merges.covered, mergedRanges: merges.overlapping,
    input: address => overlay.get(address).input,
    ...(background && { background }),
    result: formulaValues ? source.result : address => draftDataResult(overlay, source, address, inputsChanged, exampleFill || marks || extract),
    hasSpill: address => Boolean(source.formulaSpillAt(address)),
    spillRange: address => source.formulaSpillAt(address)?.range,
    occupied: address => Boolean(overlay.get(address).hyperlink),
    hidden: row => hidden?.has(row) === true || manuallyHidden(row)
  }, source.patternFillBands);
  const { preview, order, clearRows, writes } = plan;
  if (preview.kind === "fillFromExamples") {
    if (preview.requiresChoice) throw new WorkbookError("invalid-input", "Review example fill and choose a pattern before applying it.");
    if (!writes.length) throw new WorkbookError("invalid-input", "No matching results to fill. Review the range and add examples for the desired pattern.");
  }
  if (cellContents && !writes.length) {
    throw new WorkbookError("invalid-input", formulaValues
      ? "No convertible formula results in the selection. Review the formulas, errors and complete array ranges before retrying."
      : "No ordinary spaces in literal text in the selection. Review the range before retrying.");
  }
  if (extract && !writes.length) throw new WorkbookError("invalid-input", "The source has no valid citizen IDs for this output.");
  if (!writes.length && !clearRows?.length) return;
  const bounds = Object.freeze({ ...preview.output });
  const scopes = workbookCleanupWriteScopes(plan);
  source.authorize(scopes);
  if (order) {
    const origin = overlay.worksheetList().find(sheet => sheet.id === target.sheetId)?.origin;
    const restriction = source.sortRestriction(origin?.sheetId ?? target.sheetId);
    if (restriction) throw new WorkbookError("command-unavailable", restriction);
    reorderWorkbookDraftCells(overlay, source.translate, order, new Set(clearRows));
  } else if (clearRows) {
    for (const row of clearRows) {
      for (let column = bounds.startColumn; column <= bounds.endColumn; column++) {
        const cell = overlay.get({ sheetId: bounds.sheetId, row, column });
        if (cell.input !== null || cell.hyperlink) overlay.set({ ...cell, input: null, hyperlink: null });
      }
    }
  }
  if (preview.kind === "splitTextToColumns" && preview.collisions && action.kind === "splitTextToColumns" && !action.options.overwrite) {
    throw new WorkbookError("invalid-input", `Review and confirm overwrite for ${preview.collisions} existing destination cells.`);
  }
  // Read the exact source values before moving any adjacent formulas, formats or cells.
  if (extract) insertColumn(bounds);
  let changedInputs = Boolean(clearRows?.length);
  for (const { address, input, format } of writes) {
    const cell = overlay.get(address);
    changedInputs ||= !sameWorkbookCell(cell.input, input);
    overlay.set({ ...cell, input: input && copyWorkbookCell(input), hyperlink: input || cellContents || marks ? cell.hyperlink : null,
      format: format ? patchWorkbookCellFormat(cell.format, format) : cell.format });
  }
  const effect: WorkbookDataCleanupEffect = Object.freeze({
    kind: preview.kind, source: target, output: bounds,
    affected: preview.kind === "deduplicateRows" ? preview.removedRows : preview.kind === "splitTextToColumns" ? preview.splitRows : writes.length,
    ...(preview.kind === "extractCitizenIdInfo" && { extractedField: preview.field }),
    ...(preview.kind === "splitTextToColumns" && preview.collisions > 0 && { collisions: preview.collisions }),
    ...(preview.kind === "splitTextToColumns" && preview.fieldNames && { fieldNames: Object.freeze([...preview.fieldNames]) })
  });
  return { effect, order, changedInputs, scopes };
}
