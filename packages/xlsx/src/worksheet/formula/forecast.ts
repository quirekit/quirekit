import { parseWorkbookRange, scanWorkbookFormula, workbookColumns, workbookRangeSize, workbookTransactionCellLimit,
  type WorkbookCell, type WorkbookSheet } from "@quirekit/workbook";
import type { XlsxWriteOptions } from "../../types";

const forecast = /^(?:_xlfn\.)?FORECAST\.ETS(?:\.(?:CONFINT|SEASONALITY|STAT))?$/iu;
const reference = /^\$?[A-Z]{1,3}\$?[1-9]\d{0,6}(?::\$?[A-Z]{1,3}\$?[1-9]\d{0,6})?$/iu;

/**
 * Keep numeric source caches only along unchanged, statically verifiable forecast paths.
 * A missing function is not evidence that Excel saved a name error. Conversely a changed
 * operand, computed address, or unknown name cannot prove that an old value is current.
 * @param sheet - Original sheet in the same coordinate system as the edit.
 * @param changes - All formulas plus actual changes to literals and cleared cells.
 * @param result - Local calculation at the revision being saved.
 * @returns Source positions whose numeric caches may survive a local lookup failure.
 */
export function preservedForecastCells(sheet: WorkbookSheet, changes: ReadonlyMap<number, ReadonlyMap<number, WorkbookCell | null>>,
  result: XlsxWriteOptions["result"]): ReadonlySet<number> {
  const original = new Map<number, string>();
  for (const { row, column, input } of sheet.cells) {
    if (input.kind === "formula") original.set(row * workbookColumns + column, input.formula);
  }
  const verified = new Set<number>(), visited = new Set<number>();
  let budget = workbookTransactionCellLimit;

  /** @param row - Source row. @param column - Source column. @param depth - Protected against cycles and long chains.
   * @returns Whether this unchanged expression depends on an unresolved, unchanged forecast. */
  function verify(row: number, column: number, depth: number): boolean {
    const key = row * workbookColumns + column;
    if (visited.has(key)) return verified.has(key);
    const input = changes.get(row)?.get(column);
    if (depth > 64 || input?.kind !== "formula" || original.get(key) !== input.formula) return false;
    visited.add(key);
    const current = result?.({ sheetId: sheet.id, row, column });
    if (current && current.status !== "unavailable" && !(current.status === "error" && current.code === "#NAME?")) return false;
    let depends = false;
    // Consume entire A1 operands, treating all qualified, indirect and named references as unproven.
    const tokens = [...scanWorkbookFormula(input.formula.replaceAll("$", ""))];
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i]!;
      if (token.kind === "symbol" && "=+-*/^(),%".includes(token.text)) continue;
      if (token.kind !== "word") return false;
      if (tokens[i + 1]?.text === "(") {
        if (forecast.test(token.text)) depends = true;
        else if (!/^(?:SUM|AVERAGE|MIN|MAX|ROUND|ABS)$/iu.test(token.text)) return false;
        continue;
      }
      if (/^(?:\d+\.?\d*|\.\d+)$/u.test(token.text)) continue;
      const end = tokens[i + 1]?.text === ":" ? tokens[i + 2] : undefined;
      const address = end ? token.text + ":" + end.text : token.text;
      if (!reference.test(address)) return false;
      if (end) i += 2;
      let range;
      try { range = parseWorkbookRange(sheet.id, address); }
      catch { return false; }
      if ((budget -= workbookRangeSize(range)) < 0) return false;
      for (let r = range.startRow; r <= range.endRow; r++) {
        const cells = changes.get(r);
        if (!cells) continue;
        for (let c = range.startColumn; c <= range.endColumn; c++) {
          if (!cells.has(c)) continue;
          if (!verify(r, c, depth + 1)) return false;
          depends = true;
        }
      }
    }
    if (depends) verified.add(key);
    return depends;
  }
  for (const key of original.keys()) verify(Math.floor(key / workbookColumns), key % workbookColumns, 0);
  return verified;
}
