import { formatWorkbookRange, type WorkbookCheckboxChange } from "@quirekit/workbook";

/** @param changes - Committed or proposed checkbox coverage. @returns Bounded A1 summaries and their totals. */
export function presentWorkbookCheckboxes(changes: readonly WorkbookCheckboxChange[] = []) {
  let addedCount = 0, removedCount = 0;
  const added: Array<{ sheetId: string; range: string }> = [], removed: typeof added = [];
  for (const { sheetId, before, after } of changes) {
    const previous = new Set(before.map(formatWorkbookRange));
    const next = new Set(after.map(formatWorkbookRange));
    for (const range of next) if (!previous.has(range)) {
      addedCount++;
      if (added.length < 20) added.push({ sheetId, range });
    }
    for (const range of previous) if (!next.has(range)) {
      removedCount++;
      if (removed.length < 20) removed.push({ sheetId, range });
    }
  }
  return { added, removed, addedCount, removedCount };
}
