import type { QuireCommandAgentContext } from "@quirekit/core";
import type { Node } from "@quirekit/pm";
import { pendingWordTableChange } from "../../../ai/facts/pending";
import { createWordTableMap } from "../../../map/build";
import type { WordTableMap } from "../../../map/types";

/** Parameters that count rows and columns from 1. */
interface Counts {
  readonly rowIndex?: number;
  readonly columnIndex?: number;
  readonly startRow?: number;
  readonly startColumn?: number;
  readonly rowSpan?: number;
  readonly columnSpan?: number;
  readonly count?: number;
}

/**
 * Counts the rows and columns an Agent named on the table it read in the table as it is now, which earlier calls of the
 * same edit may have reshaped: a row it named is the same row wherever it went. A row or column those calls deleted, or
 * for a deletion one already pending deletion when read, is refused with the reason.
 *
 * @param value - Parameters counted from 1 on the table as read; a deletion's `count` extends `rowIndex` or `columnIndex`.
 * @param context - Where the call runs, with the document as read.
 * @param deleting - Whether the call deletes the rows or columns it names.
 * @returns The parameters counted on the table now, or null when refused.
 */
export function countAsRead<Value>(value: Value, context: QuireCommandAgentContext, deleting = false): Value | null {
  const read = context.read;
  if (read == null || read.pos === null || context.pos === null) return value;
  const before = read.doc.nodeAt(read.pos), now = context.doc.nodeAt(context.pos);
  if (before === null || now === null || before.type !== now.type) return value;
  const was = createWordTableMap(before), is = createWordTableMap(now), readPos = read.pos, pos = context.pos;
  let refusal: string | undefined;
  const refuse = (message: string) => { refusal ??= message; return null; };
  const inside = (at: number, start: number, node: Node | null) => node !== null && start < at && at < start + node.nodeSize;
  const row = (index: number): number | null => {
    const ref = was.rows[index - 1];
    if (ref === undefined) return index;
    const pending = pendingWordTableChange(before.child(index - 1)) === "node-deletion";
    if (deleting && pending) return refuse(`Row ${index} is already deleted pending review and needs no other deletion.`);
    const at = read.map(readPos + ref.rowPos + 1);
    const found = at === null ? -1 : is.rows.findIndex(each => inside(at, pos + each.rowPos, context.doc.nodeAt(pos + each.rowPos)));
    if (found < 0 || !pending && pendingWordTableChange(now.child(found)) === "node-deletion") {
      return refuse(`Row ${index} as read was deleted by an earlier operation of this edit.`);
    }
    return found + 1;
  };
  const column = (index: number): number | null => {
    const wanted = index - 1;
    if (wanted >= was.width) return index;
    const pending = columnDeleted(before, was, wanted);
    if (deleting && pending) return refuse(`Column ${index} is already deleted pending review and needs no other deletion.`);
    for (const cell of was.explicitCells) {
      if (wanted < cell.range.startColumn || wanted >= cell.range.startColumn + cell.range.columnSpan) continue;
      const at = read.map(readPos + cell.cellPos + 1);
      const found = at === null ? undefined : is.explicitCells.find(each => inside(at, pos + each.cellPos, context.doc.nodeAt(pos + each.cellPos)));
      if (found === undefined) continue;
      const column = found.range.startColumn + wanted - cell.range.startColumn;
      if (!pending && columnDeleted(now, is, column)) break;
      return column + 1;
    }
    return refuse(`Column ${index} as read was deleted by an earlier operation of this edit.`);
  };
  const span = (start: number, length: number, count: (index: number) => number | null, noun: string): readonly [number, number] | null => {
    const found = Array.from({ length }, (_, offset) => count(start + offset));
    if (found.some(index => index === null)) return null;
    const first = found[0]!;
    if (found.some((index, offset) => index !== first + offset)) {
      return refuse(`${noun}s ${start}–${start + length - 1} as read are no longer next to each other after earlier operations of this edit; name them one by one.`);
    }
    return [first, length];
  };
  const counts = value as Counts, out: Record<string, unknown> = { ...value as object };
  const put = (start: keyof Counts, length: keyof Counts | null, found: readonly [number, number] | null) => {
    if (found === null) return;
    out[start] = found[0];
    if (length !== null && counts[length] !== undefined) out[length] = found[1];
  };
  // Only a deletion's `count` covers rows or columns; an addition's is how many to add.
  const length = deleting ? counts.count ?? 1 : 1;
  if (counts.rowIndex !== undefined) put("rowIndex", deleting ? "count" : null, span(counts.rowIndex, counts.columnIndex === undefined ? length : 1, row, "Row"));
  if (counts.columnIndex !== undefined) put("columnIndex", deleting ? "count" : null, span(counts.columnIndex, counts.rowIndex === undefined ? length : 1, column, "Column"));
  if (counts.startRow !== undefined) put("startRow", "rowSpan", span(counts.startRow, counts.rowSpan ?? 1, row, "Row"));
  if (counts.startColumn !== undefined) put("startColumn", "columnSpan", span(counts.startColumn, counts.columnSpan ?? 1, column, "Column"));
  if (refusal === undefined) return out as Value;
  read.refuse(refusal);
  return null;
}

/** @returns Whether every row's cell over a grid column is pending deletion, by itself or with its row. */
function columnDeleted(table: Node, map: WordTableMap, column: number): boolean {
  const cells = map.explicitCells.filter(cell => cell.range.startColumn <= column && column < cell.range.startColumn + cell.range.columnSpan);
  return cells.length > 0 && cells.every(cell => {
    const rowNode = table.child(cell.rowIndex);
    return pendingWordTableChange(rowNode) === "node-deletion" || pendingWordTableChange(rowNode.child(cell.cellIndex)) === "node-deletion";
  });
}
