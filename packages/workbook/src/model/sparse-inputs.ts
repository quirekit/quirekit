import type { StoredEntries } from "./store/types";
import type { WorkbookCell, WorkbookRange, WorkbookStoredCell } from "./types";

/** @param entries - Sparse items keyed by an axis position. @param start - First position. @param end - Last position.
 * @returns Populated entries in the span, checking the smaller of the axis interval and the stored positions. */
function* entriesInSpan<T>(entries: StoredEntries<T>, start: number, end: number): IterableIterator<[number, T]> {
  if (entries.size <= end - start + 1) {
    for (const entry of entries) if (entry[0] >= start && entry[0] <= end) yield entry;
  } else {
    for (let position = start; position <= end; position++) {
      const entry = entries.get(position);
      if (entry !== undefined) yield [position, entry];
    }
  }
}

/** @param rows - Sparse cell storage for one worksheet. @param range - Validated rectangle on that sheet.
 * @returns Authored inputs only, in storage order. */
export function* workbookInputsInRange(rows: StoredEntries<StoredEntries<WorkbookCell>>,
  range: WorkbookRange): IterableIterator<WorkbookStoredCell> {
  for (const [row, columns] of entriesInSpan(rows, range.startRow, range.endRow)) {
    for (const [column, input] of entriesInSpan(columns, range.startColumn, range.endColumn)) yield { row, column, input };
  }
}
