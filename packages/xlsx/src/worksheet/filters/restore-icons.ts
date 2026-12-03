import { createWorkbookDataColorReader, indexWorkbookRanges, WorkbookError, type WorkbookAddress, type WorkbookCellResult,
  type WorkbookConditionalFormat } from "@quirekit/workbook";
import type { XlsxFilterIconReader } from "./types";

const blank = { status: "value", value: null } as const;

/** @param sheetId - Native sheet whose hidden flags need an owner. @param rules - Completely mapped conditional rules.
 * @returns Sparse values and a shared icon evaluator for reconstructing the saved visibility. */
export function createXlsxFilterIcons(sheetId: string, rules: readonly WorkbookConditionalFormat[] | undefined) {
  const areas = rules?.flatMap(rule => rule.predicate.kind === "iconSet" || rule.stopIfTrue ? rule.ranges : [])
    .sort((a, b) => a.startRow - b.startRow);
  const covers = areas?.length ? indexWorkbookRanges(areas, area => area) : undefined;
  const cache = new Map<number, Map<number, WorkbookCellResult>>();
  const visuals = rules && createWorkbookDataColorReader({
    sheetId, rules, format: () => null, formulaMatches: () => undefined,
    result: ({ row, column }) => cache.get(row)?.get(column) ?? blank
  });
  return {
    /** @param address - Native cell position. @param result - Native value or cached formula result. */
    capture(address: WorkbookAddress, result: () => WorkbookCellResult): void {
      const { row, column } = address;
      if (!covers?.({ sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column }, () => true)) return;
      const values = cache.get(row) ?? new Map<number, WorkbookCellResult>();
      values.set(column, result());
      cache.set(row, values);
    },
    /** @param row - Native data row. @param column - Icon filter column. @returns Its calculated glyph, or null for no icon. */
    read: ((row, column) => {
      if (!visuals) throw new WorkbookError("calculation-unavailable", "The source icon format cannot be calculated.");
      return visuals.icon({ sheetId, row, column }) ?? null;
    }) satisfies XlsxFilterIconReader
  };
}
