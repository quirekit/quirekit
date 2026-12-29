import type { Node } from "@quirekit/pm";

/** A vertical merge while its rows are read. */
interface MergedCells {
  /** Caption of its first cell. */
  readonly first: string;
  /** Caption of the last cell read. */
  last: string;
  /** Whether a tracked change merged some of its cells. */
  pending: boolean;
}

/**
 * Finds the vertical merges a tracked change makes or extends (§17.13.5.3).
 * @param table - Table node.
 * @returns Captions of the first and last cell of each, such as `(1,1)–(3,1)`, by row.
 */
export function listPendingWordTableMerges(table: Node): readonly string[] {
  const merges: MergedCells[] = [];
  // The merge each grid column is in, by the column its cells start at.
  let open = new Map<number, MergedCells>();
  table.forEach((row, _offset, rowIndex) => {
    const next = new Map<number, MergedCells>();
    let column = Math.max(0, Number(row.attrs.gridBefore) || 0);
    row.forEach((cell, _cellOffset, cellIndex) => {
      const caption = `(${rowIndex + 1},${cellIndex + 1})`, above = open.get(column);
      const merge = cell.attrs.vMerge === "continue" ? above : cell.attrs.vMerge === "restart" ? { first: caption, last: caption, pending: false } : undefined;
      if (merge !== undefined) {
        if (merge !== above) merges.push(merge);
        merge.last = caption;
        merge.pending ||= cell.attrs.vMerge === "continue" && wasApart(cell);
        next.set(column, merge);
      }
      column += Math.max(1, Number(cell.attrs.gridSpan) || 1);
    });
    open = next;
  });
  return merges.filter(merge => merge.pending).map(merge => `${merge.first}–${merge.last}`);
}

/** @param cell - A cell a merge covers. @returns Whether its record says that it was not covered before. */
function wasApart(cell: Node): boolean {
  const record = cell.attrs.wordTableCellMergeRevision as { readonly before?: { readonly vMerge?: unknown } } | null;
  return record?.before != null && record.before.vMerge !== "continue";
}
