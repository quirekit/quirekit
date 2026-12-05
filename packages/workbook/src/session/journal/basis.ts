import { copyWorkbookCell, sameWorkbookCell } from "../../model/cell";
import { copyWorkbookAutoFilter } from "../../data/filter/index";
import { copyWorkbookWorksheetSorts, sameWorkbookWorksheetSorts } from "../../data/sort/state";
import { copyWorkbookCalculationSettings, sameWorkbookCalculationSettings } from "../../formula/settings/model";
import { sameWorkbookFormulaResults } from "../../formula/results/cache";
import { WorkbookError } from "../../model/error";
import { validateWorkbookAddress, validateWorkbookRange, workbookTransactionCellLimit } from "../../model/range";
import { copyWorkbookFloatingPicture, maximumWorkbookPictures } from "../../presentation/drawing/picture";
import { assertWorkbookDrawingGroups } from "../../presentation/drawing/group/stack";
import { copyWorkbookFloatingShape, maximumWorkbookShapes } from "../../presentation/shape/model";
import { assertWorkbookShapeConnectionGraph } from "../../presentation/shape/connections";
import type { WorkbookDrawingChange, WorkbookPlacedDrawing } from "../../presentation/drawing/types";
import { sameWorkbookDashboard } from "../../presentation/dashboard/model";
import { sameWorkbookReconciliationRule } from "../../data/assembly/reconciliation/rule";
import { copyWorkbookChart, workbookChartDataRanges } from "../../presentation/chart/model";
import { applyWorkbookChartChanges } from "../../presentation/chart/store";
import { copyWorkbookCheckboxes, sameWorkbookCheckboxes } from "../../presentation/checkbox/ranges";
import { copyWorkbookCellFormat } from "../../presentation/format";
import { copyWorkbookDimensions, hasWorkbookDimensions, sameWorkbookDimensions } from "../../presentation/dimensions/spans";
import { workbookMergeKey } from "../../presentation/merge/model";
import { copyWorkbookWorksheetView } from "../../presentation/view/settings";
import { validateWorkbookPositionEdit } from "../../structure/positions";
import { draftCellKey } from "../overlay";
import { workbookEditFingerprint } from "../fingerprint";
import type { openWorkbookPublication } from "../publication/runtime";
import type { WorkbookDraft } from "../types";

/**
 * @param workbook - Current workbook state in the serialized writer lane.
 * @param draft - Detached exact changes from a confirmed journal or an original edit.
 * @param acceptsSampledResults - Allows a confirmed new calculation to replace an automatic result that had no retained values.
 * Checks preconditions and validates values before applying any part of the patch.
 */
export function assertWorkbookJournalBasis(workbook: Awaited<ReturnType<typeof openWorkbookPublication>>, draft: WorkbookDraft,
  acceptsSampledResults = false): void {
  const directory = workbook.store.worksheetList();
  const oldSheets = new Set(directory.map(({ id }) => id));
  const nextSheets = new Set((draft.worksheetDelta?.after ?? directory).map(({ id }) => id));
  const expected = draft.worksheetDelta?.before;
  if (expected && (expected.length !== directory.length || expected.some(({ id, name, visibility, dashboard, tabColor, reconciliationRule }, index) => {
    const current = directory[index]!;
    return current.id !== id || current.name !== name || (current.visibility ?? "visible") !== (visibility ?? "visible")
      || current.tabColor !== tabColor || !sameWorkbookDashboard(current.dashboard, dashboard)
      || !sameWorkbookReconciliationRule(current.reconciliationRule, reconciliationRule);
  }))) throw mismatch();
  if (draft.changes.length > workbookTransactionCellLimit) throw new WorkbookError("resource-limit", "The workbook journal patch contains too many changes.");
  for (const range of draft.writeRanges ?? draft.ranges) validateWorkbookRange(range);
  for (const edit of draft.positionEdits ?? []) validateWorkbookPositionEdit(edit);
  if (draft.calculationSettingsChange) {
    const { before, after } = draft.calculationSettingsChange;
    if (!before || !after || !sameWorkbookCalculationSettings(workbook.calculationSettings(), copyWorkbookCalculationSettings(before))
      || sameWorkbookCalculationSettings(before, copyWorkbookCalculationSettings(after))) throw mismatch();
  }
  if (draft.formulaResultsChange) {
    const { before, after } = draft.formulaResultsChange;
    if (before !== null && !Array.isArray(before) || after !== null && !Array.isArray(after)) throw mismatch();
    const current = workbook.formulaResults();
    const settings = draft.calculationSettingsChange;
    const capturesAutomaticResults = draft.recalculation || settings?.after.mode === "manual"
      || settings && settings.before.precisionAsDisplayed !== settings.after.precisionAsDisplayed;
    if (!sameWorkbookFormulaResults(current, before ?? undefined) && !(!current && capturesAutomaticResults && acceptsSampledResults)) throw mismatch();
  }
  if (draft.formulaPendingChange?.before !== undefined && draft.formulaPendingChange.before !== (workbook.formulaPendingRevision() ?? null)) throw mismatch();

  const touched = new Map<string, Set<number>>();
  for (const { address, before, after, format, hyperlink } of draft.changes) {
    validateWorkbookAddress(address);
    const { sheetId } = address;
    const stored = oldSheets.has(sheetId), kept = nextSheets.has(sheetId);
    if (!stored && !kept || !kept && (after !== null || format?.after || hyperlink?.after)) throw mismatch();
    const positions = touched.get(sheetId) ?? new Set<number>();
    const key = draftCellKey(address);
    if (positions.has(key)) throw new WorkbookError("invalid-input", "A workbook journal patch changes a cell more than once.");
    positions.add(key);
    touched.set(sheetId, positions);
    if (!sameWorkbookCell(stored ? workbook.store.get(address) : null, before)
      || format && !sameJournalValue(workbook.formats.get(address), format.before)) throw mismatch();
    if (after) copyWorkbookCell(after);
    if (format?.after) copyWorkbookCellFormat(format.after);
  }

  // Metadata preconditions prevent an inverse from replacing another participant's newer object or rule.
  for (const { sheetId, before, after } of draft.filterChanges ?? []) {
    if (!oldSheets.has(sheetId) && !nextSheets.has(sheetId) || after && !nextSheets.has(sheetId)
      || !sameJournalValue(workbook.store.autoFilter(sheetId), before)) throw mismatch();
    if (after) copyWorkbookAutoFilter(after, sheetId);
  }
  const filters = new Map(draft.filterChanges?.map(({ sheetId, after }) => [sheetId, after]));
  const sortSheets = new Set<string>();
  for (const { sheetId, before, after } of draft.sortChanges ?? []) {
    const current = workbook.store.sorts(sheetId);
    const filter = workbook.store.autoFilter(sheetId)?.range;
    if (sortSheets.has(sheetId) || !oldSheets.has(sheetId) && !nextSheets.has(sheetId) || after && !nextSheets.has(sheetId)
      || !sameWorkbookWorksheetSorts(current, copyWorkbookWorksheetSorts(before, sheetId, filter))) throw mismatch();
    sortSheets.add(sheetId);
    copyWorkbookWorksheetSorts(after, sheetId, filters.has(sheetId) ? filters.get(sheetId)?.range : filter);
  }
  for (const [sheetId, after] of filters) {
    if (!sortSheets.has(sheetId)) copyWorkbookWorksheetSorts(workbook.store.sorts(sheetId), sheetId, after?.range);
  }
  for (const { sheetId, before, after } of draft.viewChanges ?? []) {
    if (!oldSheets.has(sheetId) && !nextSheets.has(sheetId) || !sameJournalValue(workbook.store.worksheetView(sheetId), before)) throw mismatch();
    copyWorkbookWorksheetView(after);
  }
  const dimensions = new Set<string>();
  for (const { sheetId, before, after } of draft.dimensionChanges ?? []) {
    if (dimensions.has(sheetId) || !oldSheets.has(sheetId) && !nextSheets.has(sheetId)
      || !nextSheets.has(sheetId) && hasWorkbookDimensions(after)
      || !sameWorkbookDimensions(workbook.store.worksheetDimensions(sheetId), copyWorkbookDimensions(before))) throw mismatch();
    dimensions.add(sheetId);
    copyWorkbookDimensions(after);
  }
  for (const { sheetId, before } of draft.validationChanges ?? []) {
    if (!sameJournalValue(workbook.dataValidations(sheetId), before)) throw mismatch();
  }
  const checkboxSheets = new Set<string>();
  for (const { sheetId, before, after } of draft.checkboxChanges ?? []) {
    if (checkboxSheets.has(sheetId) || !oldSheets.has(sheetId) && !nextSheets.has(sheetId) || !nextSheets.has(sheetId) && after.length
      || !sameWorkbookCheckboxes(workbook.checkboxRanges(sheetId), copyWorkbookCheckboxes(sheetId, before).ranges)) throw mismatch();
    checkboxSheets.add(sheetId);
    copyWorkbookCheckboxes(sheetId, after);
  }
  for (const { sheetId, before } of draft.conditionalFormatChanges ?? []) {
    if (!sameJournalValue(workbook.conditionalFormats(sheetId), before)) throw mismatch();
  }
  for (const { sheetId, removed } of draft.mergeChanges ?? []) {
    const keys = new Set(workbook.mergedRanges(sheetId).map(workbookMergeKey));
    if (removed.some(range => !keys.has(workbookMergeKey(range)))) throw mismatch();
  }
  const pictures = draft.pictureChanges?.length
    ? assertPlacedDrawingBasis(workbook.pictures(), draft.pictureChanges, nextSheets, copyWorkbookFloatingPicture, maximumWorkbookPictures) : undefined;
  const shapes = draft.shapeChanges?.length
    ? assertPlacedDrawingBasis(workbook.shapes(), draft.shapeChanges, nextSheets, copyWorkbookFloatingShape, maximumWorkbookShapes) : undefined;
  if (shapes) assertWorkbookShapeConnectionGraph(shapes);
  const drawingChanges = [...draft.pictureChanges ?? [], ...draft.shapeChanges ?? [], ...draft.chartChanges ?? []];
  if (new Set(drawingChanges.map(change => change.id)).size !== drawingChanges.length) throw mismatch();
  if (draft.chartChanges?.length) {
    const charts = workbook.charts();
    for (const { id, before, beforeIndex, after } of draft.chartChanges) {
      const index = charts.findIndex(chart => chart.id === id);
      if (before ? index !== beforeIndex || !sameJournalValue(charts[index], before) : index !== -1) throw mismatch();
      if (after) {
        const chart = copyWorkbookChart(after);
        if (chart.id !== id || !nextSheets.has(chart.anchor.sheetId)
          || workbookChartDataRanges(chart).some(range => !nextSheets.has(range.sheetId))) throw mismatch();
      }
    }
  }
  if (drawingChanges.length) {
    const charts = draft.chartChanges?.length ? applyWorkbookChartChanges(workbook.charts(), draft.chartChanges) : workbook.charts();
    assertWorkbookDrawingGroups(charts, pictures ? [...pictures.values()] : workbook.pictures(), shapes ? [...shapes.values()] : workbook.shapes());
  }
}

/** @param originals - Published objects. @param changes - Reversible object patch. @param owners - Proposed worksheet directory.
 * @param copy - Validates each resulting object. @param limit - Maximum live objects of this kind.
 * @returns The validated successor collection. */
function assertPlacedDrawingBasis<Definition extends WorkbookPlacedDrawing>(originals: readonly Definition[],
  changes: readonly WorkbookDrawingChange<Definition>[], owners: ReadonlySet<string>,
  copy: (drawing: Definition) => Definition, limit: number): ReadonlyMap<string, Definition> {
  const objects = new Map(originals.map(shape => [shape.id, shape]));
  const touched = new Set<string>();
  for (const { id, before, after } of changes) {
    if (touched.has(id) || !sameJournalValue(objects.get(id) ?? null, before)) throw mismatch();
    touched.add(id);
    if (after) {
      const drawing = copy(after);
      if (drawing.id !== id || !owners.has(drawing.anchor.sheetId)) throw mismatch();
      objects.set(id, drawing);
    } else objects.delete(id);
  }
  if (objects.size > limit || [...objects.values()].some(drawing => !owners.has(drawing.anchor.sheetId))) throw mismatch();
  return objects;
}

/** @param current - Canonical metadata. @param prior - JSON persisted by a host. @returns Semantic equality regardless of property order. */
function sameJournalValue(current: unknown, prior: unknown): boolean {
  return current === prior || workbookEditFingerprint(current) === workbookEditFingerprint(prior);
}

/** @returns A conflict with the stated predecessor. */
function mismatch(): WorkbookError {
  return new WorkbookError("stale-revision", "The workbook inputs or metadata no longer match the transaction's predecessor.");
}
