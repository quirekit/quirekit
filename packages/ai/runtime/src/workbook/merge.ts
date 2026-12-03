import type { WorkbookMergeChange } from "@quirekit/workbook";
import { presentWorkbookRange } from "./view";

/** @param changes - Exact workbook merge changes. @returns Counts and a bounded selection of affected ranges. */
export function presentWorkbookMergeChanges(changes: readonly WorkbookMergeChange[] = []) {
  const added: ReturnType<typeof presentWorkbookRange>[] = [], removed: ReturnType<typeof presentWorkbookRange>[] = [];
  let addedCount = 0, removedCount = 0;
  for (const change of changes) {
    addedCount += change.added.length;
    removedCount += change.removed.length;
    added.push(...change.added.slice(0, 20 - added.length).map(presentWorkbookRange));
    removed.push(...change.removed.slice(0, 20 - removed.length).map(presentWorkbookRange));
  }
  return { added, removed, addedCount, removedCount };
}
