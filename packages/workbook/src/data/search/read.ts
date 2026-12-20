import { workbookLiteralResult } from "../../model/cell";
import { workbookSearchAreas } from "./areas";
import type { WorkbookAddress, WorkbookCell, WorkbookCellResult, WorkbookRange, WorkbookStoredCell } from "../../model/types";
import { createWorkbookSearchBudget } from "./budget";
import { compileWorkbookSearch } from "./pattern";
import type { WorkbookSearchFormatter, WorkbookSearchMatch, WorkbookSearchOptions } from "./types";

/** @param result - Calculated value or error. @returns Default display for a host without number formatting. */
function resultText(result: WorkbookCellResult): string {
  if (result.status === "error") return result.code;
  if (result.status !== "value" || result.value === null) return "";
  return typeof result.value === "boolean" ? (result.value ? "TRUE" : "FALSE") : String(result.value);
}

/** @param input - A stored worksheet cell. @returns Its authored text if searchable. */
export function workbookSearchInput(input: WorkbookCell): string {
  return input.kind === "formula" ? input.formula : input.kind === "value" ? resultText(workbookLiteralResult(input)) : "";
}

/** @param ranges - Selected areas, in requested worksheet order. @param options - Matching and order.
 * @param inputs - Sparse cell iterator. @param calculated - The current revision's formula results.
 * @param formatValue - Optional host formatter for values. @returns Matching cells in sheet and search order. */
export function findWorkbookCells(ranges: readonly WorkbookRange[], options: WorkbookSearchOptions,
  inputs: (target: WorkbookRange) => Iterable<WorkbookStoredCell>, calculated: (address: WorkbookAddress) => WorkbookCellResult,
  formatValue: WorkbookSearchFormatter = (_address, result) => resultText(result)): WorkbookSearchMatch[] {
  const budget = createWorkbookSearchBudget();
  const match = compileWorkbookSearch(options, budget.text);
  const lookIn = options.lookIn ?? "all";
  const matches: WorkbookSearchMatch[] = [];
  for (const { range, includes } of workbookSearchAreas(ranges)) {
    const sheetMatches: WorkbookSearchMatch[] = [];
    for (const { row, column, input } of inputs(range)) {
      if (!includes(row, column)) continue;
      budget.cell();
      if (input.kind === "image") continue;
      const address = { sheetId: range.sheetId, row, column };
      const authored = workbookSearchInput(input);
      const found = lookIn !== "values" && !match(authored).next().done;
      if (!found && lookIn === "formulas") continue;
      const value = formatValue(address, input.kind === "formula" ? calculated(address) : workbookLiteralResult(input));
      if (found || (lookIn === "values" || value !== authored) && !match(value).next().done) {
        sheetMatches.push({ address, value, ...(input.kind === "formula" && { formula: input.formula }) });
      }
    }
    // Search visits arbitrary sparse storage order; navigation must follow the selected scan direction.
    sheetMatches.sort(({ address: a }, { address: b }) =>
      options.order === "columns" ? a.column - b.column || a.row - b.row : a.row - b.row || a.column - b.column);
    for (const hit of sheetMatches) matches.push(hit);
  }
  return matches;
}
