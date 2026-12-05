import { WorkbookError, indexWorkbookRanges, workbookColumns, workbookRows, type WorkbookRange } from "@quirekit/workbook";
import type { WorkbookRoomProtectedRange } from "./types";

/** @param range - Recorded protection bounds. @returns Whether the policy covers the whole worksheet. */
export function isWorkbookRoomWorksheetProtection(range: WorkbookRange): boolean {
  return range.startRow === 0 && range.startColumn === 0 && range.endRow === workbookRows - 1 && range.endColumn === workbookColumns - 1;
}

/** @param rules - New confirmed protection list. @returns Indexed checks against the actual write scopes. */
export function indexWorkbookRoomProtection(rules: readonly WorkbookRoomProtectedRange[]) {
  const bySheet = new Map<string, WorkbookRange[]>();
  for (const { range } of rules) {
    const entries = bySheet.get(range.sheetId) ?? [];
    entries.push(range);
    bySheet.set(range.sheetId, entries);
  }
  const indexes = new Map([...bySheet].map(([id, ranges]) => [id, indexWorkbookRanges(
    ranges.sort((a, b) => a.startRow - b.startRow || a.startColumn - b.startColumn), range => range
  )]));

  /** @param scopes - Whole affected rectangles before a write. @returns Whether any protected position would be edited. */
  return function overlaps(scopes: readonly WorkbookRange[]): boolean {
    return scopes.some(scope => indexes.get(scope.sheetId)?.(scope, () => true));
  };
}

/** @returns A shared diagnostic for commands rejected by current room protection. */
export function deniedWorkbookProtection(): WorkbookError {
  return new WorkbookError("permission-denied", "写入会改动受保护区域。请选择可编辑的单元格。");
}
