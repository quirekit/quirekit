import { ordered } from "../../worksheet/data/order";
import { defaultWorkbookCalculationSettings, emptyWorkbookDimensions, projectWorkbookStructuredTables, sameWorkbookAutoFilter,
  sameWorkbookCalculationSettings, sameWorkbookCell, sameWorkbookCheckboxes, sameWorkbookConditionalFormats, sameWorkbookDimensions,
  sameWorkbookFormulaResults, sameWorkbookHyperlinks, sameWorkbookMerges, sameWorkbookPrintLayout, sameWorkbookStructuredTableLayout,
  sameWorkbookValidations, sameWorkbookWorksheetSorts, sameWorkbookWorksheetView, workbookPositionEdits, workbookRowVisibilityChanged,
  type WorkbookSnapshot } from "@quirekit/workbook";
import { sameXlsxComments } from "../../comments/package/write";
import { sameXlsxCharts } from "../../drawing/write/workbook";
import { sameXlsxPictures } from "../../drawing/write/pictures";
import { sameXlsxShapes } from "../../drawing/write/shapes";
import { xlsxExternalLinksChanged } from "../../external-links/formulas";
import { openArchive } from "../../opc/archive";
import { sameXlsxPivots } from "../../pivot/package/write";
import { supportsXlsxStructuredFormulas } from "../../table/ownership";
import { sameXlsxStructuredTables } from "../../table/write";
import type { XlsxWorkbookFile } from "../../types";
import { sameXlsxDashboards } from "../dashboard";
import { sameXlsxReconciliationRules } from "../assembly/reconciliation";
import { sameXlsxMergeRecipes } from "../assembly/merge";
import { assertXlsxPositionWrites } from "../positions";
import type { XlsxPackage } from "../types";
import { assertWorksheetDirectory, sameWorksheetDirectory, sameWorksheetStructure } from "../worksheets";
import { writeXlsxPackage } from "../write";
import type { XlsxSourceWriteState } from "./types";

/** @param source - Native metadata and the authored baseline associated with the original bytes.
 * @param state - Original file and edit restrictions from the same import.
 * @returns Save operation that preserves the archive when no authored changes require write-back. */
export function createXlsxSourceWriter(source: Omit<XlsxPackage, "parts"> & { readonly baseline: WorkbookSnapshot },
  state: XlsxSourceWriteState): XlsxWorkbookFile["write"] {
  const { baseline, appearance, sheetPaths, printLayoutRestrictions } = source;
  const { original, sheets, restrictions, worksheetRestriction, axisRestrictions, sortRestrictions, cellShiftRestrictions, freezeRestrictions } = state;
  /** @param snapshot - Authored workbook at one revision. @param options - Host result readers for that revision.
   * @returns Detached original bytes when possible, or a new archive reflecting the authorized changes. */
  return function write(snapshot, options = {}) {
    const externalLinksChanged = xlsxExternalLinksChanged(baseline.externalLinks, snapshot.externalLinks);
    const mediaUnchanged = sameImageAssets(baseline, snapshot);
    const inputsUnchanged = sameWorkbookInputs(baseline, snapshot)
      && (mediaUnchanged || sameCellImageAssets(baseline, snapshot));
    const calculationChanged = !sameWorkbookCalculationSettings(baseline.calculationSettings ?? defaultWorkbookCalculationSettings,
      snapshot.calculationSettings ?? defaultWorkbookCalculationSettings)
      || !sameWorkbookFormulaResults(baseline.formulaResults, snapshot.formulaResults)
      || (baseline.formulaPendingRevision !== undefined) !== (snapshot.formulaPendingRevision !== undefined);
    const namesChanged = JSON.stringify(baseline.definedNames ?? []) !== JSON.stringify(snapshot.definedNames ?? []);
    const pivotsChanged = !sameXlsxPivots(baseline, snapshot);
    const nativeTablesChanged = !sameXlsxStructuredTables(baseline, snapshot);
    const nativeTableLayoutsChanged = nativeTablesChanged && !sameXlsxStructuredTables(baseline, snapshot, sameWorkbookStructuredTableLayout);
    const commentsChanged = !sameXlsxComments(baseline, snapshot);
    const mergeRecipesChanged = !sameXlsxMergeRecipes(baseline.tableMergeRecipes, snapshot.tableMergeRecipes);
    const dashboardsChanged = !sameXlsxDashboards(baseline.sheets, snapshot.sheets);
    const reconciliationRulesChanged = !sameXlsxReconciliationRules(baseline.sheets, snapshot.sheets);
    const directoryChanged = !sameWorksheetDirectory(sheets, snapshot.sheets);
    const directoryStructureChanged = !sameWorksheetStructure(sheets, snapshot.sheets);
    const tabColorsChanged = !directoryStructureChanged && snapshot.sheets.some((sheet, index) => sheet.tabColor !== sheets[index]?.tabColor);
    const structureChanged = directoryStructureChanged || workbookPositionEdits(snapshot).length > 0;
    const hyperlinksChanged = !directoryStructureChanged && snapshot.sheets.some((sheet, index) =>
      !sameWorkbookHyperlinks(sheets[index]?.hyperlinks, sheet.hyperlinks));
    const filterChanged = !directoryStructureChanged && snapshot.sheets.some((sheet, index) => !sameWorkbookAutoFilter(sheet.autoFilter, sheets[index]?.autoFilter));
    const sortsChanged = !directoryStructureChanged && snapshot.sheets.some((sheet, index) => !sameWorkbookWorksheetSorts(sheet.sorts, sheets[index]?.sorts));
    const viewChanged = !directoryStructureChanged && snapshot.sheets.some((sheet, index) => !sameWorkbookWorksheetView(sheet.view, sheets[index]?.view));
    const dimensionsChanged = !directoryStructureChanged && snapshot.sheets.some((sheet, index) => !sameWorkbookDimensions(sheet.dimensions, sheets[index]?.dimensions));
    const manualVisibilityChanged = dimensionsChanged && snapshot.sheets.some((sheet, index) =>
      workbookRowVisibilityChanged(sheets[index]?.dimensions ?? emptyWorkbookDimensions, sheet.dimensions ?? emptyWorkbookDimensions));
    const mergesChanged = !directoryStructureChanged && snapshot.sheets.some((sheet, index) => !sameWorkbookMerges(sheets[index]?.merges, sheet.merges));
    const validationsChanged = !directoryStructureChanged && snapshot.sheets.some((sheet, index) => !sameWorkbookValidations(sheet.validations, sheets[index]?.validations));
    const checkboxesChanged = !directoryStructureChanged && snapshot.sheets.some((sheet, index) => !sameWorkbookCheckboxes(sheet.checkboxes, sheets[index]?.checkboxes));
    const conditionalChanged = !directoryStructureChanged && snapshot.sheets.some((sheet, index) => !sameWorkbookConditionalFormats(sheet.conditionalFormats, sheets[index]?.conditionalFormats));
    if (inputsUnchanged && mediaUnchanged && !externalLinksChanged && !calculationChanged && !namesChanged
      && !pivotsChanged && !nativeTablesChanged && !commentsChanged && !mergeRecipesChanged && !dashboardsChanged && !reconciliationRulesChanged
      && !hyperlinksChanged && !validationsChanged && !checkboxesChanged && !conditionalChanged
      && !structureChanged && !directoryChanged && !tabColorsChanged && !filterChanged && !sortsChanged && !viewChanged && !dimensionsChanged
      && !mergesChanged && sameXlsxCharts(baseline, snapshot) && sameXlsxPictures(baseline, snapshot) && sameXlsxShapes(baseline, snapshot)
      && !snapshot.sheets.some(sheet => sheet.formats?.length)) return original.slice();
    if (restrictions.size > 0) throw new Error(`原文件仅可原样下载：${[...restrictions].join("、")}。`);
    if (snapshot.dateSystem !== baseline.dateSystem) throw new Error("原文件的日期系统无法修改。");
    if (printLayoutRestrictions?.size) for (const sheet of snapshot.sheets) {
      const originalId = sheet.origin?.sheetId ?? sheet.id;
      const reason = printLayoutRestrictions.get(originalId);
      if (reason && !sameWorkbookPrintLayout(sheets.find(item => item.id === originalId)?.view?.printLayout, sheet.view?.printLayout)) {
        throw new Error(reason);
      }
    }
    if (directoryChanged || tabColorsChanged) {
      if (worksheetRestriction) throw new Error(worksheetRestriction);
      assertWorksheetDirectory(snapshot.sheets, sheetPaths);
    }
    assertXlsxPositionWrites(snapshot, axisRestrictions, cellShiftRestrictions, sortRestrictions, freezeRestrictions, baseline.structuredTables);
    const currentTableLayout = projectWorkbookStructuredTables(appearance, snapshot.structuredTables ?? baseline.structuredTables ?? [], "replace");
    if (currentTableLayout && !supportsXlsxStructuredFormulas(snapshot, currentTableLayout)) throw new Error("原生表公式使用暂未支持的结构化引用组合。");
    // Release the inflated parts after import. A changed, authorized save starts from the exact original archive.
    const parts = openArchive(original);
    return writeXlsxPackage({ ...source, parts }, snapshot, options,
      !inputsUnchanged || externalLinksChanged || calculationChanged || namesChanged || pivotsChanged || nativeTableLayoutsChanged || structureChanged || filterChanged || manualVisibilityChanged);
  };
}

/**
 * @param left - Original input projection.
 * @param right - Current committed workbook.
 * @returns Whether the file can be returned byte-for-byte.
 */
function sameWorkbookInputs(left: WorkbookSnapshot, right: WorkbookSnapshot): boolean {
  if (left.dateSystem !== right.dateSystem || left.sheets.length !== right.sheets.length) return false;
  return left.sheets.every((sheet, index) => {
    const updated = right.sheets[index];
    if (!updated || sheet.name !== updated.name || sheet.id !== updated.id || sheet.cells.length !== updated.cells.length) return false;
    // Workbench snapshots are already row-major. Compare them without allocating a second address index.
    const before = ordered(sheet.cells), after = ordered(updated.cells);
    return before.every(({ row, column, input }, offset) => {
      const current = after[offset]!;
      return row === current.row && column === current.column && sameWorkbookCell(input, current.input);
    });
  });
}

/** @param left - Source workbook. @param right - Saved snapshot. @returns Whether all encoded image resources match the source. */
function sameImageAssets(left: WorkbookSnapshot, right: WorkbookSnapshot): boolean {
  const before = left.imageAssets ?? [], after = right.imageAssets ?? [];
  if (before.length !== after.length) return false;
  const resources = new Map(after.map(asset => [asset.id, asset]));
  return before.every(asset => {
    const counterpart = resources.get(asset.id);
    return counterpart?.mimeType === asset.mimeType && counterpart.data === asset.data;
  });
}

/** @param left - Source checkpoint. @param right - Snapshot with equal cell placements.
 * @returns Whether all rasters referenced by cells are unchanged. */
function sameCellImageAssets(left: WorkbookSnapshot, right: WorkbookSnapshot): boolean {
  const before = new Map(left.imageAssets?.map(asset => [asset.id, asset]));
  const after = new Map(right.imageAssets?.map(asset => [asset.id, asset]));
  for (const sheet of left.sheets) for (const { input } of sheet.cells) {
    if (input.kind !== "image") continue;
    const original = before.get(input.assetId), current = after.get(input.assetId);
    if (!original || current?.mimeType !== original.mimeType || current.data !== original.data) return false;
  }
  return true;
}
