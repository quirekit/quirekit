import { workbookRangesOverlap } from "./range";
import type { WorkbookRange } from "./types";

/** Bounds of a balanced subtree in a single worksheet. */
interface WorkbookRangeNode<Entry> {
  /** Value and its worksheet footprint. */
  readonly entry: Entry;
  /** Bounding rectangle for pruning this subtree. */
  readonly bounds: WorkbookRange;
  /** Earlier entries in row-major order. */
  readonly before?: WorkbookRangeNode<Entry> | undefined;
  /** Later entries in row-major order. */
  readonly after?: WorkbookRangeNode<Entry> | undefined;
}

/** @param entries - Entries in row-major order from one worksheet. @param rangeOf - Geometry of each entry.
 * @returns A visitor that prunes off-target subtrees without expanding rectangles to cells. */
export function indexWorkbookRanges<Entry>(entries: readonly Entry[], rangeOf: (entry: Entry) => WorkbookRange) {
  /** @param start - Inclusive index. @param end - Exclusive index. @returns The balanced subtree. */
  function build(start: number, end: number): WorkbookRangeNode<Entry> | undefined {
    if (start >= end) return;
    const index = start + Math.floor((end - start) / 2);
    const entry = entries[index]!;
    const before = build(start, index), after = build(index + 1, end);
    let bounds = rangeOf(entry);
    for (const child of [before?.bounds, after?.bounds]) {
      if (!child) continue;
      bounds = { sheetId: bounds.sheetId, startRow: Math.min(bounds.startRow, child.startRow),
        startColumn: Math.min(bounds.startColumn, child.startColumn), endRow: Math.max(bounds.endRow, child.endRow),
        endColumn: Math.max(bounds.endColumn, child.endColumn) };
    }
    return { entry, bounds, before, after };
  }
  const root = build(0, entries.length);

  /** @param target - Optional query region. @param visit - Return true to end after a match.
   * @returns Whether the visitor ended the search. */
  return function scan(target: WorkbookRange, visit: (entry: Entry) => boolean): boolean {
    /** @param node - Current subtree. @returns Whether the visitor ended the search. */
    function walk(node: WorkbookRangeNode<Entry> | undefined): boolean {
      return Boolean(node && workbookRangesOverlap(node.bounds, target) && (walk(node.before)
        || (workbookRangesOverlap(rangeOf(node.entry), target) && visit(node.entry)) || walk(node.after)));
    }
    return walk(root);
  };
}
