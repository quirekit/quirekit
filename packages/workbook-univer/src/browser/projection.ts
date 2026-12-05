import { DateSystem, type ICellData, type IObjectMatrixPrimitiveType } from "@univerjs/core";
import { SetRangeValuesMutation, type ISetRangeValuesMutationParams } from "@univerjs/sheets";
import type { FUniver } from "@univerjs/core/facade";
import { isWorkbookSort, projectWorkbookAppearance, projectWorkbookStructuredTables, sameWorkbookCell, sameWorkbookInputValue, workbookColumns, workbookPositionEdits, workbookRows,
  workbookStructuredTableLayoutChanges, type WorkbookAddress, type WorkbookCell, type WorkbookCellResult, type WorkbookRevisionEvent } from "@quirekit/workbook";
import { gridLayout, gridStyleId } from "./presentation/sheet";
import { replayGridOrderStyles } from "./presentation/range-order";
import { createGridArrayProjection } from "./presentation/array-results";
import { createGridFormulaProjection } from "./projection/formula-results";
import type { GridCellImageInput } from "./presentation/image/types";
import { readGridPresentation } from "./projection/source";
import type { GridBaseAxisSizes } from "./presentation/dimensions/types";
import { gridStyle, workbookNormalFontMetrics } from "./presentation/styles";
import { projectWorkbookGridView } from "./presentation/view/geometry";
import { projectGridWorksheetVisibility } from "./presentation/view/worksheet";
import type { WorkbookGridOptions } from "./types";
import { toGridArrayValue, toGridCell } from "./values";

/**
 * @param options - Authoritative workbook and file display data.
 * @param api - Browser grid command service.
 * @returns The initial browser document and a committed patch projector.
 */
export function createGridProjection(options: WorkbookGridOptions, api: FUniver, refreshOrderedSheets?: (sheetIds: readonly string[]) => void) {
  const { workbook: session, drawings = [], cellImages, parent } = options;
  const source = readGridPresentation(session);
  let appearance = projectWorkbookStructuredTables(projectWorkbookAppearance(options.appearance, workbookPositionEdits(source), source.sheets),
    source.structuredTables ?? [], source.structuredTables === undefined ? "merge" : "replace");
  const styles = appearance?.styles ?? [];
  const { digitWidth, indentUnit } = workbookNormalFontMetrics(parent.ownerDocument, appearance?.normal);
  const formulas = createGridFormulaProjection();
  const imageInputs: GridCellImageInput[] = [];
  const authoredFormats = new Set<string>();
  const arrayValues = createGridArrayProjection(session.formulaSpills);
  const baseSizes = new Map<string, GridBaseAxisSizes>();
  /**
   * @param address - Spreadsheet cell.
   * @returns Key stable in this workbook.
   */
  const key = ({ sheetId, row, column }: WorkbookAddress) => JSON.stringify([sheetId, row, column]);

  /** @param address - Current worksheet location. @returns Authored format, imported style reference or inherited layout. */
  function styleAt(address: WorkbookAddress): ICellData["s"] {
    if (authoredFormats.has(key(address))) return gridStyle(session.readFormat(address), indentUnit);
    const source = appearance?.sheets.get(address.sheetId)?.cellStyles[address.row]?.[address.column];
    return gridStyleId(source, styles.length) ?? null;
  }

  /**
   * @param address - Cell to read from the published session.
   * @param input - New authored contents at this revision.
   * @param result - Already-read formula result during initial projection.
   * @returns Data payload for the grid.
   */
  function project(address: WorkbookAddress, input: WorkbookCell | null, result?: WorkbookCellResult): ICellData | null {
    const formulaResult = result ?? (input?.kind === "formula" ? session.readCell(address).result : undefined);
    const data = toGridCell(input, formulaResult, input?.kind === "value" && input.textRuns?.length ? session.readFormat(address) : undefined);
    if (!input) {
      const cell = session.readCell(address);
      if (cell.spill) return toGridArrayValue(cell.result);
    }
    return data;
  }

  const workbook = api.createWorkbook({
    id: source.id, name: source.name, sheetOrder: source.sheets.map(sheet => sheet.id),
    dateSystem: source.dateSystem === "1904" ? DateSystem.Date1904 : DateSystem.Date1900,
    styles: Object.fromEntries(styles.map((style, index) => [String(index), gridStyle(style, indentUnit)])),
    ...(appearance?.normal && { defaultStyle: gridStyle(appearance.normal, indentUnit) }),
    sheets: Object.fromEntries(source.sheets.map(sheet => {
      const view = session.worksheetView(sheet.id);
      const cellData: IObjectMatrixPrimitiveType<ICellData> = {};
      let lastRow = view.scrollAnchor?.row ?? view.freeze.rows;
      let lastColumn = view.scrollAnchor?.column ?? view.freeze.columns;
      // Project authored cells and collect sparse paint dependencies in one pass through the published revision.
      source.visitInputs(sheet.id, (row, column, input, result) => {
        const address = { sheetId: sheet.id, row, column };
        const data = project(address, input, result)!;
        (cellData[row] ??= {})[column] = data;
        if (input.kind === "formula") formulas.record(address, data);
        else if (input.kind === "image") imageInputs.push({ address, input });
        lastRow = Math.max(lastRow, row);
        lastColumn = Math.max(lastColumn, column);
      });
      for (const { row, column, data } of arrayValues.cells(sheet.id)) {
        (cellData[row] ??= {})[column] = data;
        lastRow = Math.max(lastRow, row);
        lastColumn = Math.max(lastColumn, column);
      }
      for (const { row, column } of sheet.formats ?? []) {
        lastRow = Math.max(lastRow, row);
        lastColumn = Math.max(lastColumn, column);
      }
      for (const { row, column } of sheet.hyperlinks ?? []) {
        lastRow = Math.max(lastRow, row);
        lastColumn = Math.max(lastColumn, column);
      }
      for (const [row, images] of cellImages?.get(sheet.id) ?? []) {
        lastRow = Math.max(lastRow, row);
        for (const column of images.keys()) lastColumn = Math.max(lastColumn, column);
      }
      const basis = appearance?.sheets.get(sheet.id);
      const layout = gridLayout(cellData, basis, digitWidth, styles.length, [lastRow, lastColumn],
        drawings.filter(drawing => drawing.anchor.sheetId === sheet.id), sheet.merges ?? basis?.merges ?? [], sheet.dimensions);
      baseSizes.set(sheet.id, layout.base);
      for (const { row, column } of sheet.formats ?? []) {
        const address = { sheetId: sheet.id, row, column };
        authoredFormats.add(key(address));
        const data = cellData[row] ??= {};
        data[column] = { ...data[column], s: gridStyle(session.readFormat(address), indentUnit) };
      }
      return [sheet.id, { id: sheet.id, name: sheet.name, cellData, ...layout.settings, ...projectWorkbookGridView(view),
        hidden: projectGridWorksheetVisibility(sheet.visibility) }];
    }))
  });

  /**
   * @param event - Committed patch and revision.
   * @returns Whether every visual sheet update was accepted.
   */
  function apply(event: WorkbookRevisionEvent): boolean {
    const updates = new Map<string, IObjectMatrixPrimitiveType<ICellData>>();
    /**
     * @param address - Destination cell.
     * @param data - Detached cell input and optional complete format.
     */
    function write({ sheetId, row, column }: WorkbookAddress, data: ICellData): void {
      const cells = updates.get(sheetId) ?? {};
      const columns = cells[row] ??= {};
      columns[column] = { ...columns[column], ...data };
      updates.set(sheetId, cells);
    }

    const manual = session.calculationSettings().mode === "manual";
    const tables = workbookStructuredTableLayoutChanges(event.receipt.structuredTableChanges);
    const beforeSort = appearance;
    const sorted = event.positionEdits?.filter(isWorkbookSort) ?? [];
    if (sorted.length) appearance = projectWorkbookAppearance(appearance, sorted);
    let refreshFormulas = Boolean(event.receipt.definedNameChanges?.length || event.receipt.calculationSettingsChange
      || event.receipt.recalculation || !manual && (tables.length || event.receipt.externalLinksChanged));
    for (const { address, before, after, format } of event.changes) {
      const inputChanged = !sameWorkbookCell(before, after);
      if (!inputChanged && !format) continue;
      // Track this formula's committed result before refreshing dependents, so the second pass preserves its format patch.
      const data = project(address, after) ?? { v: null, t: null, f: null, p: null };
      if (before?.kind === "formula" || after?.kind === "formula") formulas.record(address, data);
      if (format) {
        if (format.after) authoredFormats.add(key(address));
        else authoredFormats.delete(key(address));
        write(address, { ...data, s: styleAt(address) });
      } else write(address, data);
      refreshFormulas ||= !manual && !sameWorkbookInputValue(before, after);
    }
    replayGridOrderStyles(beforeSort, appearance, sorted, address => write(address, { s: styleAt(address) }));
    if (refreshFormulas) formulas.refresh(session, write);
    arrayValues.apply(write, address => session.readCell(address).input !== null);
    for (const { after } of tables) {
      if (!after) continue;
      const { sheetId, endRow, endColumn } = after.range;
      const sheet = workbook.getSheetBySheetId(sheetId);
      if (!sheet) return false;
      if (endRow >= sheet.getMaxRows()) sheet.setRowCount(Math.min(workbookRows, endRow + 100));
      if (endColumn >= sheet.getMaxColumns()) sheet.setColumnCount(Math.min(workbookColumns, endColumn + 20));
    }
    const orderedSheets: string[] = [];
    for (const [subUnitId, cellValue] of updates) {
      const sheet = workbook.getSheetBySheetId(subUnitId);
      if (!sheet) return false;
      let lastRow = 0;
      for (const row of Object.keys(cellValue)) lastRow = Math.max(lastRow, Number(row) + 1);
      if (lastRow > sheet.getMaxRows()) sheet.setRowCount(Math.min(workbookRows, lastRow + 100));
      let lastColumn = 0;
      for (const row of Object.values(cellValue)) lastColumn = Math.max(lastColumn, ...Object.keys(row).map(column => Number(column) + 1));
      if (lastColumn > sheet.getMaxColumns()) sheet.setColumnCount(Math.min(workbookColumns, lastColumn + 20));
      if (!api.syncExecuteCommand<ISetRangeValuesMutationParams>(SetRangeValuesMutation.id, {
        unitId: workbook.getId(), subUnitId, cellValue, isOverrideStyle: true
      })) return false;
      const order = options.filterView?.rowProjection?.(subUnitId);
      if (order && Object.entries(cellValue).some(([row, cells]) => cells && Object.keys(cells).some(column => {
        const address = { sheetId: subUnitId, row: Number(row), column: Number(column) };
        return order.display(address) !== address;
      }))) orderedSheets.push(subUnitId);
    }
    if (orderedSheets.length) refreshOrderedSheets?.(orderedSheets);
    return true;
  }

  return { workbook, apply, sheets: source.sheets, digitWidth, indentUnit, baseSizes, imageInputs };
}
