import { WorkbookError } from "../../model/error";
import { validateWorkbookRange, workbookRangeSize, workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookAddress, WorkbookCellResult, WorkbookRange, WorkbookValue } from "../../model/types";
import type { WorkbookDuplicateFrequency, WorkbookDuplicateFrequencyOptions, WorkbookDuplicateFrequencyPage } from "./types";

/**
 * @param target - Actual range, including a title row when requested.
 * @param headers - Whether the first row is a title.
 * @param read - Consistent source-value reader.
 * @returns Sorted groups and counts for the full range.
 */
export function countWorkbookDuplicates(
  target: WorkbookRange, headers: boolean, read: (address: WorkbookAddress) => WorkbookCellResult
) {
  validateWorkbookRange(target);
  if (workbookRangeSize(target) > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", `Select at most ${workbookTransactionCellLimit} cells to count repeated values.`);
  }
  const values = new Map<WorkbookValue, { value: WorkbookValue; count: number; first: WorkbookAddress }>();
  const { sheetId, startRow, endRow, startColumn, endColumn } = target;
  let comparedCells = 0;
  for (let row = startRow + Number(headers); row <= endRow; row++) {
    for (let column = startColumn; column <= endColumn; column++) {
      const address = { sheetId, row, column };
      const result = read(address);
      if (result.status === "pending" || result.status === "unavailable") {
        throw new WorkbookError("calculation-unavailable", "Wait for calculation before counting repeated values.");
      }
      if (result.status !== "value" || result.value === null) continue;
      const value = result.value;
      if (typeof value === "string" && value.trim() === "") continue;
      const key = typeof value === "string" ? value.toLowerCase() : value;
      const group = values.get(key);
      if (group) group.count++;
      else values.set(key, { value, count: 1, first: address });
      comparedCells++;
    }
  }
  const groups: readonly WorkbookDuplicateFrequency[] = [...values.values()]
    .filter(group => group.count > 1).sort((a, b) => b.count - a.count);
  return { groups, comparedCells, repeatedCells: groups.reduce((total, group) => total + group.count, 0) };
}

/** @param target - Worksheet scope. @param options - Title and page settings. @param read - Published results.
 * @returns Full counts and a page of repeated value records. */
export function pageWorkbookDuplicates(
  target: WorkbookRange, { headers = false, offset = 0, limit = 30 }: WorkbookDuplicateFrequencyOptions,
  read: (address: WorkbookAddress) => WorkbookCellResult
): WorkbookDuplicateFrequencyPage {
  if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new WorkbookError("invalid-input", "Use a nonnegative offset and a page of 1 to 100 repeated values.");
  }
  const { groups, comparedCells, repeatedCells } = countWorkbookDuplicates(target, headers, read);
  const page = Object.freeze(groups.slice(offset, offset + limit).map(group => Object.freeze({ ...group, first: Object.freeze(group.first) })));
  return Object.freeze({ groupCount: groups.length, comparedCells, repeatedCells, groups: page, nextOffset: offset + page.length < groups.length ? offset + page.length : null });
}
