import { CellValueType, type ICellData, type IObjectMatrixPrimitiveType, type IRange, type Nullable } from "@univerjs/core";
import type { FormulaDataModel, IArrayFormulaRangeType, IArrayFormulaUnitCellType } from "@univerjs/engine-formula";
import { formatWorkbookSpillReferences, isWorkbookSpreadsheetErrorCode, WorkbookError, workbookColumns, workbookRangeSize, workbookSpillAnchor, workbookTransactionCellLimit, type WorkbookCachedFormulaResult,
  type WorkbookAddress, type WorkbookCellChange, type WorkbookCellResult, type WorkbookFormulaSpill,
  type WorkbookStoredFormulaResult } from "@quirekit/workbook";
import { fromUniverResult } from "../cells";
import { toUniverResultData } from "./result-cache";

/** @param cell - Native array cell. @returns Its computed value, error, or unavailable cache. */
function arrayValue(cell: Nullable<ICellData>): WorkbookCachedFormulaResult {
  // Spill children have no formula text. Univer stores errors as STRING
  // and explicit text such as VALUETOTEXT(NA()) as FORCE_STRING.
  if (cell?.t === CellValueType.STRING && typeof cell.v === "string" && isWorkbookSpreadsheetErrorCode(cell.v)) {
    return { status: "error", code: cell.v };
  }
  const result = fromUniverResult(cell || null);
  if (result.status === "error") return result;
  if (result.status === "value" && result.value !== null) return { status: "value", value: result.value };
  return { status: "unavailable" };
}

// Some explicitly array-producing functions return a scalar when only one result remains.
const explicitArray = /^=\s*(?:_xlfn\.(?:_xlws\.)?)?(?:ANCHORARRAY|FILTER|RANDARRAY|SEQUENCE|SORT|SORTBY|TRANSPOSE|UNIQUE)\s*\(/iu;

/** @param formula - Authored or projected formula. @returns Whether the top-level operation can retain one array result. */
export function isUniverArraySourceFormula(formula: string): boolean {
  if (explicitArray.test(formula)) return true;
  return formula.trimEnd().endsWith("#") && explicitArray.test(formatWorkbookSpillReferences(formula, "function").formula);
}

/** @param retained - Previously calculated values, including native array ranges.
 * @param projectNames - Resolves dynamic names in the authored expression. @returns Incremental array source tracking. */
export function trackUniverArraySources(retained: readonly WorkbookStoredFormulaResult[] | undefined, projectNames: (address: WorkbookAddress, formula: string) => string) {
  const arrays = new Map<string, Map<number, WorkbookAddress>>();
  /** @param address - Source formula position. @param dynamic - Whether it is known to return an array. */
  function record(address: WorkbookAddress, dynamic: boolean): void {
    const { sheetId, row, column } = address;
    const positions = arrays.get(sheetId) ?? new Map<number, WorkbookAddress>();
    const key = row * workbookColumns + column;
    if (dynamic) {
      positions.set(key, address);
      arrays.set(sheetId, positions);
    } else positions.delete(key);
  }
  for (const { spill } of retained ?? []) {
    if (spill) record(workbookSpillAnchor(spill.range), true);
  }
  return {
    /** @param address - Authored formula location during the opening pass.
     * @param formula - Source expression before shared formula compression. */
    observe(address: WorkbookAddress, formula: string): void {
      if (isUniverArraySourceFormula(projectNames(address, formula))) record(address, true);
    },
    /** @param changes - Authored changes installed in the calculation projection. */
    update(changes: readonly WorkbookCellChange[]): void {
      for (const { address, after } of changes) {
        record(address, after?.kind === "formula" && isUniverArraySourceFormula(projectNames(address, after.formula)));
      }
    },
    /** @param results - Native arrays available after calculation. @returns Array output including scalar remnants. */
    complete(results: readonly WorkbookFormulaSpill[]): readonly WorkbookFormulaSpill[] {
      const seen = new Map<string, Set<number>>();
      for (const { range } of results) {
        const address = workbookSpillAnchor(range);
        record(address, true);
        const positions = seen.get(address.sheetId) ?? new Set<number>();
        seen.set(address.sheetId, positions);
        positions.add(address.row * workbookColumns + address.column);
      }
      const scalar: WorkbookFormulaSpill[] = [];
      for (const [sheetId, positions] of arrays) for (const [key, { row, column }] of positions) {
        if (!seen.get(sheetId)?.has(key)) {
          scalar.push({ range: { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column }, values: [] });
        }
      }
      return scalar.length ? [...results, ...scalar] : results;
    }
  };
}

/**
 * @param model - Native range and cell metadata after the same calculation.
 * @param unitId - Active workbook ID.
 * @param readSource - Final result written to the authored cell.
 * @returns One output rectangle per dynamic formula in workbook coordinates.
 */
export function readUniverFormulaSpills(model: FormulaDataModel, unitId: string,
  readSource: (address: WorkbookAddress) => WorkbookCellResult): readonly WorkbookFormulaSpill[] {
  const data = model.getArrayFormulaCellData()[unitId];
  const spills: WorkbookFormulaSpill[] = [];
  let retained = 0;
  for (const [sheetId, matrix] of Object.entries(model.getArrayFormulaRange()[unitId] ?? {})) {
    const cells = data?.[sheetId];
    if (!cells) continue;
    for (const rowKey of Object.keys(matrix)) {
      const row = Number(rowKey);
      const columns = matrix[row];
      if (!columns) continue;
      for (const columnKey of Object.keys(columns)) {
        const column = Number(columnKey);
        const native = columns[column];
        const source = cells[row]?.[column];
        if (!native || !source) continue;
        // The native range can describe the intended extent after the source reports an obstruction.
        const top = readSource({ sheetId, row, column });
        const blocked = top.status === "error" && top.code === "#SPILL!";
        const range = { sheetId, startRow: row, startColumn: column,
          endRow: blocked ? row : native.endRow, endColumn: blocked ? column : native.endColumn };
        retained += workbookRangeSize(range);
        if (retained > workbookTransactionCellLimit) {
          throw new WorkbookError("resource-limit", `Dynamic array output exceeds ${workbookTransactionCellLimit} cells.`);
        }
        const values: WorkbookCachedFormulaResult[] = [];
        for (let y = range.startRow; y <= range.endRow; y++) {
          for (let x = range.startColumn; x <= range.endColumn; x++) {
            if (x !== column || y !== row) values.push(arrayValue(cells[y]?.[x]));
          }
        }
        spills.push({ range, values });
      }
    }
  }
  return spills;
}

/**
 * @param model - Formula projection whose authored cells are already installed.
 * @param unitId - Active workbook ID.
 * @param results - Authoritative calculation retained from a file, history, or room publication.
 */
export function seedUniverFormulaSpills(model: FormulaDataModel, unitId: string, results: readonly WorkbookStoredFormulaResult[]): void {
  const ranges: NonNullable<IArrayFormulaRangeType[string]> = {};
  const cells: NonNullable<IArrayFormulaUnitCellType[string]> = {};
  for (const { sheetId, row, column, result, spill } of results) {
    if (!spill) continue;
    const { startRow, endRow, startColumn, endColumn } = spill.range;
    const range: IRange = { startRow, endRow, startColumn, endColumn };
    const anchors: IObjectMatrixPrimitiveType<IRange> = ranges[sheetId] ??= {};
    (anchors[row] ??= {})[column] = range;
    const values = cells[sheetId] ??= {};
    let offset = 0;
    for (let y = startRow; y <= endRow; y++) {
      for (let x = startColumn; x <= endColumn; x++) {
        const value = y === row && x === column ? result : spill.values[offset++]!;
        (values[y] ??= {})[x] = toUniverResultData(value);
      }
    }
  }
  if (!Object.keys(ranges).length) return;
  // Use native array metadata so formulas can read saved children without making them authored blockers.
  model.setArrayFormulaRange({ [unitId]: ranges });
  model.setArrayFormulaCellData({ [unitId]: cells });
}
