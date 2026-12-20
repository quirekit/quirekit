import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex } from "@noble/hashes/utils";
import { workbookRangeSize, workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookWorksheetIdentity } from "../../structure/types";
import { parseWorkbookNameTarget } from "../names/target";
import { scanWorkbookFormula } from "../tokens";

const producer = /^=\s*(?:_xlfn\.)?(?:FORECAST\.ETS(?:\.(CONFINT|SEASONALITY|STAT))?|(TRANSLATE|DETECTLANGUAGE))\s*\(/iu;

/** @param formula - Complete authored expression.
 * @returns The family allowed to use a saved result. Unknown names and locally computed functions stay with the solver. */
export function workbookSavedFormulaKind(formula: string): "forecast" | "language" | undefined {
  const call = producer.exec(formula);
  return call && call[2] ? "language" : call ? "forecast" : undefined;
}

/** Resolve only direct calls with typed constants or bounded cell references. No formula evaluation occurs here.
 * @param formula - Expression as stored in the imported workbook.
 * @param sheetId - Owner of unqualified references.
 * @param sheets - Complete directory, including worksheets after the formula.
 * @returns Direct operands in argument order, or no proof for a name, expression or computed range. */
export function workbookSavedFormulaRanges(formula: string, sheetId: string, sheets: readonly WorkbookWorksheetIdentity[]): WorkbookRange[] | undefined {
  const call = producer.exec(formula);
  if (!call || !formula.trimEnd().endsWith(")")) return;
  const body = formula.trimEnd().slice(call[0].length, -1);
  const args: string[] = [];
  let start = 0;
  for (const token of scanWorkbookFormula(body)) {
    if (token.text === "(" || token.text === ")") return;
    if (token.text !== ",") continue;
    args.push(body.slice(start, token.start).trim());
    start = token.end;
  }
  args.push(body.slice(start).trim());
  const language = call[2]?.toUpperCase();
  const kind = call[1]?.toUpperCase();
  const series = kind === "SEASONALITY" || kind === "STAT" ? 0 : 1;
  const required = language ? 1 : kind === "SEASONALITY" ? 2 : 3;
  const maximum = language ? (language === "TRANSLATE" ? 3 : 1) : kind === "SEASONALITY" ? 4 : kind === "CONFINT" ? 7 : 6;
  if (args.length < required || args.length > maximum) return;
  const ranges: WorkbookRange[] = [];
  let size = 0;
  for (const [index, arg] of args.entries()) {
    if (!arg && index >= required) continue;
    if (!arg || arg.startsWith("=")) return;
    const data = !language && (index === series || index === series + 1);
    try {
      const target = parseWorkbookNameTarget(arg, sheets, sheetId);
      if (!data && target.kind === "value" && typeof target.value === (language ? "string" : "number")) continue;
      if (target.kind !== "range" || target.wholeAxis || target.spill) return;
      const cells = workbookRangeSize(target.range);
      if ((!data && cells !== 1) || (size += cells) > workbookTransactionCellLimit) return;
      ranges.push(target.range);
    } catch { return; }
  }
  return ranges;
}

/** Compare typed operands exactly, treating a blank, error or calculated input as unverifiable.
 * @param formula - Original call, including constants and sheet qualifiers.
 * @param ranges - Validated static argument ranges in expression order.
 * @param read - Original literals only. Formula caches must not be accepted as source data.
 * @returns Comparison digest for this call, or undefined when proof is incomplete. */
export function workbookSavedFormulaSource(formula: string, ranges: readonly WorkbookRange[],
  read: (sheetId: string, row: number, column: number) => number | string | undefined): string | undefined {
  const family = workbookSavedFormulaKind(formula);
  if (!family) return;
  const values: (number | string)[] = [];
  for (const range of ranges) {
    for (let row = range.startRow; row <= range.endRow; row++) {
      for (let column = range.startColumn; column <= range.endColumn; column++) {
        const value = read(range.sheetId, row, column);
        if (value === undefined || (family === "language" ? typeof value !== "string" : !Number.isFinite(value))) return;
        values.push(value);
      }
    }
  }
  // A snapshot may outlive deleted rows. Never retain a second copy of their contents in the formula.
  return bytesToHex(sha256(JSON.stringify([formula, values])));
}
