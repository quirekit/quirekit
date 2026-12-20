import { BooleanNumber, DateSystem, LifecycleService, LifecycleStages, UniverInstanceType,
  type ICellData, type IObjectMatrixPrimitiveType, type IWorkbookData, type Univer, type Workbook } from "@univerjs/core";
import { IDefinedNamesService, ISheetRowFilteredService, Lexer } from "@univerjs/engine-formula";
import { SheetInterceptorService } from "@univerjs/sheets";
import { combineWorkbookFilteredRows, workbookColumns, workbookLayoutHiddenRows, workbookRows,
  type indexWorkbookFormulaResults, type WorkbookAppearance, type WorkbookCalculationSource, type WorkbookCell, type WorkbookSnapshot } from "@quirekit/workbook";
import { toUniverCell } from "../../cells";
import { bindUniverFilters } from "../../visibility";
import type { createUniverExternalFormulaResults } from "../external-results";
import type { createUniverDefinedNames } from "../names";
import { applyUniverInputPrecision, type createUniverDisplayPrecision } from "../precision/source";
import { toUniverResultData } from "../result-cache";
import { trackUniverArraySources } from "../spill";
import { shareUniverFilledFormulas } from "../shared";
import { SharedFormulaLexer } from "../shared-dependencies";
import { UniverWorkbookFormulaDataModel } from "./rows";

/** @param snapshot - Owned checkpoint for an isolated calculation or recovery.
 * @returns A sparse reader of its existing cell records. */
export function univerCheckpointInputs(snapshot: WorkbookSnapshot): WorkbookCalculationSource {
  const cells = new Map(snapshot.sheets.map(sheet => [sheet.id, sheet.cells]));
  return {
    ...snapshot,
    /** @param sheetId - Worksheet in the checkpoint. @param visit - Synchronous input consumer. */
    visitInputs(sheetId, visit) {
      for (const { row, column, input } of cells.get(sheetId)!) visit(row, column, input);
    }
  };
}

/** @param univer - Headless runtime with calculation and workbook plugins installed.
 * @param snapshot - Authored worksheet values and formulas. @param appearance - Effective manual row visibility.
 * @param names - Native defined names. @param external - Registry for values supplied by external producers.
 * @param cached - Retained formula results from the same source.
 * @param shareFilledFormulas - Enables native shared formulas in the automatic calculation projection.
 * @param precision - Display precision resolver for this workbook, when enabled.
 * @returns Native workbook with independent filter and calculation services. */
export async function createUniverCalculationUnit(univer: Univer, snapshot: WorkbookCalculationSource, appearance: WorkbookAppearance | undefined,
  names: ReturnType<typeof createUniverDefinedNames>, external: ReturnType<typeof createUniverExternalFormulaResults>,
  cached: ReturnType<typeof indexWorkbookFormulaResults> | undefined, shareFilledFormulas: boolean,
  precision: ReturnType<typeof createUniverDisplayPrecision> | undefined) {
  const { structuredTables } = snapshot;
  const arraySources = trackUniverArraySources(snapshot.formulaResults, names.arrayFormula);
  let valuesOnly = !snapshot.formulaResults && snapshot.formulaPendingRevision === undefined
    && !snapshot.definedNames?.length && !snapshot.externalLinks?.length && !structuredTables?.length;
  const sharedFormulas = new Set<string>();
  // Finish the entire data projection before registering the native unit. A cancelled pass never exposes partial sheets.
  const sheets = [];
  for (const sheet of snapshot.sheets) {
    let hasFormulas = false;
    const cellData: IObjectMatrixPrimitiveType<ICellData> = {};
    /** @param row - Source row. @param column - Source column. @param input - Validated authored cell. */
    function project(row: number, column: number, input: WorkbookCell): void {
      const address = { sheetId: sheet.id, row, column };
      if (input.kind === "formula") {
        hasFormulas = true;
        arraySources.observe(address, input.formula);
      }
      const producer = external.set(address, input);
      const cell = (producer ? toUniverCell(input) : names.cell(address, input))!;
      const result = producer ?? (input.kind === "formula" ? cached?.(address) : undefined);
      (cellData[row] ??= {})[column] = result ? { ...cell, ...toUniverResultData(result) } : applyUniverInputPrecision(cell, address, precision);
    }
    if (snapshot.visitInputsInBatches) await snapshot.visitInputsInBatches(sheet.id, project);
    else snapshot.visitInputs(sheet.id, project);
    if (hasFormulas || sheet.conditionalFormats?.length || appearance?.sheets.get(sheet.id)?.conditionalPreviews?.length) valuesOnly = false;
    if (hasFormulas && shareFilledFormulas) {
      const anchors = shareUniverFilledFormulas(cellData, external.empty ? undefined : (row, column) => external.has(sheet.id, row, column));
      for (const formula of anchors) sharedFormulas.add(formula);
    }
    const hidden = workbookLayoutHiddenRows(appearance?.sheets.get(sheet.id), sheet.dimensions);
    const rowData = Object.fromEntries([...hidden].map(row => [row, { hd: BooleanNumber.TRUE }]));
    sheets.push([sheet.id, { id: sheet.id, name: sheet.name, rowCount: workbookRows, columnCount: workbookColumns, cellData, rowData }] as const);
  }
  // Forward references are only verifiable after every worksheet has been projected.
  const projected = Object.fromEntries(sheets);
  external.reconcile((id, row, column) => projected[id]?.cellData[row]?.[column], ({ sheetId, row, column }, data) => {
    projected[sheetId]!.cellData[row]![column] = data;
  });
  // Browser Facade plugins augment FUniver globally. The calculation projection uses its own registered model services.
  const workbook = univer.createUnit<IWorkbookData, Workbook>(UniverInstanceType.UNIVER_SHEET, {
    id: snapshot.id, name: snapshot.name, sheetOrder: snapshot.sheets.map(sheet => sheet.id),
    dateSystem: snapshot.dateSystem === "1904" ? DateSystem.Date1904 : DateSystem.Date1900,
    ...(snapshot.calculationSettings && { calculationSettings: snapshot.calculationSettings }),
    sheets: projected
  });
  const injector = univer.__getInjector();
  if (Object.keys(names.catalog).length) injector.get(IDefinedNamesService).registerDefinedNames(workbook.getUnitId(), names.catalog);
  if (sharedFormulas.size) {
    const lexer = injector.get(Lexer);
    if (lexer instanceof SharedFormulaLexer) lexer.register(workbook.getUnitId(), sharedFormulas);
  }
  // Keep filter-hidden rows separate so SUBTOTAL can include manually hidden rows when requested.
  const filters = bindUniverFilters(snapshot.sheets, ({ id, autoFilter }) => combineWorkbookFilteredRows([
    autoFilter, ...(appearance?.sheets.get(id)?.tables?.map(table => table.filter?.value)
      ?? structuredTables?.filter(table => table.range.sheetId === id).map(table => table.filter) ?? [])
  ]), injector.get(SheetInterceptorService), workbook.getUnitId());
  injector.get(UniverWorkbookFormulaDataModel).bindRowFilters(workbook.getUnitId(), filters.rows);
  const filterRuntime = injector.get(ISheetRowFilteredService).register((id, sheetId, row) => id === workbook.getUnitId() && filters.has(sheetId, row));
  univer.onDispose(() => { filterRuntime.dispose(); filters.dispose(); });
  // In a browser the formula plugin activates its scheduler at Rendered. Headless mode has no view to advance that stage.
  injector.get(LifecycleService).stage = LifecycleStages.Rendered;
  return { workbook, injector, arraySources, valuesOnly };
}
