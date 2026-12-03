import { WorkbookError } from "../../model/error";
import { validateWorkbookAddress, workbookColumns, workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookAddress, WorkbookCellResult, WorkbookSnapshot } from "../../model/types";
import { indexWorkbookFormulaSpills, workbookSpillOffset } from "./spill";
import type { WorkbookCachedFormulaResult, WorkbookFormulaResultsChange, WorkbookFormulaSpill, WorkbookFormulaSpillSummary,
  WorkbookStoredFormulaResult } from "./types";

/** @param result - Engine result or external cache value. @returns A detached result that can be journaled. */
export function copyWorkbookFormulaResult(result: WorkbookCellResult): WorkbookCachedFormulaResult {
  if (result?.status === "value") {
    const { value } = result;
    if (value === null) return Object.freeze({ status: "unavailable" });
    if (typeof value === "string" || typeof value === "boolean" || typeof value === "number" && Number.isFinite(value)) {
      return Object.freeze({ status: "value", value });
    }
  }
  if (result?.status === "error" && typeof result.code === "string" && /^#\S{1,40}$/u.test(result.code)) {
    return Object.freeze({ status: "error", code: result.code });
  }
  if (result?.status === "unavailable") return Object.freeze({ status: "unavailable" });
  if (result?.status === "pending") throw new WorkbookError("operation-conflict", "Wait for the current formula calculation to finish.");
  throw new WorkbookError("invalid-input", "Invalid saved formula result.");
}

/** @param count - Number of formula results in a complete retained calculation. */
function checkResultCount(count: number): void {
  if (count > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", `Retaining a calculation can cover at most ${workbookTransactionCellLimit} formula and output cells.`);
  }
}

/** @param values - Retained results. @returns Indexed reads of formula entries at their authored locations. */
function indexWorkbookFormulaEntries(values: readonly WorkbookStoredFormulaResult[]) {
  const sheets = new Map<string, Map<number, WorkbookStoredFormulaResult>>();
  checkResultCount(values.length);
  for (const entry of values) {
    validateWorkbookAddress(entry);
    const cells = sheets.get(entry.sheetId) ?? new Map<number, WorkbookStoredFormulaResult>();
    const key = entry.row * workbookColumns + entry.column;
    if (cells.has(key)) throw new WorkbookError("invalid-input", "A formula result has a duplicate address.");
    if (entry.spill && (entry.spill.range.sheetId !== entry.sheetId
      || entry.spill.range.startRow !== entry.row || entry.spill.range.startColumn !== entry.column)) {
      throw new WorkbookError("invalid-input", "A saved dynamic array is missing its formula source.");
    }
    cells.set(key, entry);
    sheets.set(entry.sheetId, cells);
  }
  /** @param address - Formula location. @returns Cached value, if indexed. */
  return (address: WorkbookAddress) => sheets.get(address.sheetId)?.get(address.row * workbookColumns + address.column);
}

/** @param values - Retained results. @returns Indexed values at authored formula positions. */
export function indexWorkbookFormulaResults(values: readonly WorkbookStoredFormulaResult[]) {
  const entries = indexWorkbookFormulaEntries(values);
  /** @param address - Formula location. @returns Its cached result, if indexed. */
  return (address: WorkbookAddress) => entries(address)?.result;
}

/** @param snapshot - Authored formula positions. @param read - Calculator or validated cache reader.
 * @param spills - Dynamic arrays settled with these results.
 * @returns Frozen results in workbook and stored-cell order. */
export function captureWorkbookFormulaResults(snapshot: WorkbookSnapshot,
  read: (address: WorkbookAddress) => WorkbookCellResult, spills: readonly WorkbookFormulaSpill[] = []): readonly WorkbookStoredFormulaResult[] {
  const results: WorkbookStoredFormulaResult[] = [];
  const indexed = indexWorkbookFormulaSpills(spills);
  let found = 0;
  for (const { id: sheetId, cells } of snapshot.sheets) {
    for (const { row, column, input } of cells) {
      const address = { sheetId, row, column };
      const spill = indexed.at(address);
      if (spill && (input.kind !== "formula" || input.externalResult || workbookSpillOffset(spill, address) !== 0)) {
        throw new WorkbookError("invalid-input", "Dynamic array results would overwrite an entered cell.");
      }
      if (input.kind !== "formula") continue;
      checkResultCount(results.length + indexed.derived + 1);
      if (spill) found++;
      results.push(Object.freeze({ ...address, result: copyWorkbookFormulaResult(input.externalResult ?? read(address)),
        ...(spill && { spill: Object.freeze({ range: Object.freeze({ ...spill.range }), values: Object.freeze(spill.values.map(copyWorkbookFormulaResult)) }) }) }));
    }
  }
  if (found !== spills.length) throw new WorkbookError("invalid-input", "A dynamic array must belong to an entered formula.");
  return Object.freeze(results);
}

/** @param snapshot - Checkpoint with optional retained results. @returns Indexed results if every authored formula is covered. */
export function retainWorkbookFormulaResults(snapshot: WorkbookSnapshot) {
  if (snapshot.formulaResults === undefined) return undefined;
  if (!Array.isArray(snapshot.formulaResults)) throw new WorkbookError("invalid-input", "Invalid saved formula results.");
  const source = indexWorkbookFormulaResults(snapshot.formulaResults);
  const spills = snapshot.formulaResults.flatMap(entry => entry.spill ? [entry.spill] : []);
  const entries = captureWorkbookFormulaResults(snapshot, address => {
    const result = source(address);
    if (!result) throw new WorkbookError("invalid-input", "A saved calculation is missing a formula result.");
    return result;
  }, spills);
  if (entries.length !== snapshot.formulaResults.length) {
    throw new WorkbookError("invalid-input", "A saved calculation addresses a cell without a formula.");
  }
  const formulas = indexWorkbookFormulaResults(entries);
  const arrays = indexWorkbookFormulaSpills(Object.freeze(entries.flatMap(entry => entry.spill ? [entry.spill] : [])));
  return { entries, spills: arrays,
    /** @param address - Authored formula or derived cell. @returns Its exact result when stored. */
    read(address: WorkbookAddress): WorkbookCachedFormulaResult | undefined {
      const spill = arrays.at(address);
      return spill?.values[workbookSpillOffset(spill, address) - 1] ?? formulas(address);
    } };
}

/** @param left - First result. @param right - Second result. @returns Whether they represent the same value or error. */
export function sameWorkbookCachedFormulaResult(left: WorkbookCachedFormulaResult, right: WorkbookCachedFormulaResult): boolean {
  if (left.status === "value") return right.status === "value" && left.value === right.value;
  if (left.status === "error") return right.status === "error" && left.code === right.code;
  return right.status === "unavailable";
}

/** @param left - Prior array output. @param right - Later array output. @returns Whether their shape and values match. */
export function sameWorkbookFormulaSpill(left?: WorkbookFormulaSpill, right?: WorkbookFormulaSpill): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  const a = left.range, b = right.range;
  return a.sheetId === b.sheetId && a.startRow === b.startRow && a.startColumn === b.startColumn
    && a.endRow === b.endRow && a.endColumn === b.endColumn && left.values.length === right.values.length
    && left.values.every((value, index) => sameWorkbookCachedFormulaResult(value, right.values[index]!));
}

/** @param left - First retained calculation. @param right - Second retained calculation. @returns Whether every result is the same. */
export function sameWorkbookFormulaResults(left?: readonly WorkbookStoredFormulaResult[], right?: readonly WorkbookStoredFormulaResult[]): boolean {
  if (left === right) return true;
  if (!left || !right || left.length !== right.length) return false;
  const indexed = indexWorkbookFormulaEntries(left);
  return right.every(entry => {
    const result = indexed(entry);
    return !!result && sameWorkbookCachedFormulaResult(result.result, entry.result) && sameWorkbookFormulaSpill(result.spill, entry.spill);
  });
}

/** @param change - Actual staged calculation. @returns Bounded changed array footprints in stable order. */
export function summarizeWorkbookFormulaSpills(change?: WorkbookFormulaResultsChange): WorkbookFormulaSpillSummary | undefined {
  if (!change) return;
  const { before, after } = change;
  if (!before?.some(entry => entry.spill) && !after?.some(entry => entry.spill)) return;
  const old = indexWorkbookFormulaEntries(before ?? []);
  const next = indexWorkbookFormulaEntries(after ?? []);
  let count = 0;
  const sample: WorkbookFormulaSpillSummary["sample"][number][] = [];
  /** @param former - Source before calculation. @param current - Source after calculation. */
  function remember(former?: WorkbookStoredFormulaResult, current?: WorkbookStoredFormulaResult): void {
    if (former && current && sameWorkbookCachedFormulaResult(former.result, current.result)
      && sameWorkbookFormulaSpill(former.spill, current.spill)) return;
    count++;
    if (sample.length < 12) sample.push({ before: former?.spill?.range ?? null, after: current?.spill?.range ?? null });
  }
  for (const entry of after ?? []) if (entry.spill) remember(old(entry), entry);
  for (const entry of before ?? []) if (entry.spill && !next(entry)?.spill) remember(entry);
  return count ? { count, sample } : undefined;
}
