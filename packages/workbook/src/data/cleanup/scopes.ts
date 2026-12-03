import { workbookColumns } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookCleanupPlan } from "./types";

/** @param plan - Particular edits and row movement. @returns Rectangles whose cells may change. */
export function workbookCleanupWriteScopes({ preview, order, clearRows, writes }: WorkbookCleanupPlan): readonly WorkbookRange[] {
  const { output } = preview;
  const spans: WorkbookRange[] = [];
  if (clearRows) {
    const affected = new Set(clearRows);
    for (const [offset, destination] of order?.destinations.entries() ?? []) {
      if (destination !== output.startRow + offset) affected.add(destination);
    }
    for (const row of [...affected].sort((a, b) => a - b)) spans.push({ ...output, startRow: row, endRow: row });
  }
  let current: WorkbookRange | undefined;
  for (const { address: { row, column } } of writes) {
    if (current && current.startRow === row && current.endColumn === column - 1) {
      current = { ...current, endColumn: column };
    } else {
      if (current) spans.push(current);
      current = { ...output, startRow: row, endRow: row, startColumn: column, endColumn: column };
    }
  }
  if (current) spans.push(current);

  // Coalesce consecutive rows of the same width while retaining holes and skipped target positions.
  const compact: WorkbookRange[] = [];
  const previous = new Map<number, number>();
  for (const range of spans) {
    const key = range.startColumn * workbookColumns + range.endColumn;
    const index = previous.get(key);
    const earlier = index === undefined ? undefined : compact[index];
    if (earlier && earlier.endRow + 1 === range.startRow) compact[index!] = { ...earlier, endRow: range.endRow };
    else { previous.set(key, compact.length); compact.push(range); }
  }
  return Object.freeze(compact.map(range => Object.freeze(range)));
}
