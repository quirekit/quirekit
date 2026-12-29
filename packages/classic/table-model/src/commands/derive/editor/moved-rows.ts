import { addWordTableEdit } from "@quirekit/classic-revision-contract";
import { Transform, type Node as PMNode, type Transaction } from "@quirekit/pm";
import type { MoveWordTableRowsCommandOptions } from "../../types";
import { getMoveRangeInsertionIndex } from "../shared/move-range";

/**
 * Writes a move of rows as an insertion at their destination and a deletion where they were, each registered, so tracked
 * changes record it that way: the standard has no mark for a moved row (§17.13.5.14, .18).
 *
 * @param tr - Transaction receiving the move.
 * @param tablePos - Position of the table in `tr.doc`.
 * @param previous - The table before the move.
 * @param next - The table after it.
 * @param options - Which rows move, and where.
 * @returns Whether it was written; false, with nothing written, when moving the rows alone does not make `next`, such as
 *   when a repair changed more of the table.
 */
export function writeMovedWordTableRows(
  tr: Transaction,
  tablePos: number,
  previous: PMNode,
  next: PMNode,
  options: MoveWordTableRowsCommandOptions
): boolean {
  const { from, to = from, targetIndex } = options;
  const count = to - from + 1, landing = getMoveRangeInsertionIndex(from, to, targetIndex);
  const moved = Array.from({ length: count }, (_, index) => next.child(landing + index));
  // The rows that go are after the ones put in when they move up.
  const leaving = targetIndex <= from ? from + count : from;
  const move = new Transform(tr.doc).insert(rowStart(previous, tablePos, targetIndex), moved);
  const inserted = move.doc.nodeAt(tablePos)!;
  move.delete(rowStart(inserted, tablePos, leaving), rowStart(inserted, tablePos, leaving + count));
  if (move.steps.length !== 2 || !move.doc.nodeAt(tablePos)?.eq(next)) return false;

  const first = tr.steps.length, range = (start: number) => Array.from({ length: count }, (_, index) => start + index);
  for (const step of move.steps) tr.step(step);
  // Rows put in are counted in the table after that step, rows taken away in the table before theirs, which is the same.
  addWordTableEdit(tr, { from: first, to: first + 1, edit: { kind: "insert", rows: range(targetIndex) } });
  addWordTableEdit(tr, { from: first + 1, to: first + 2, edit: { kind: "delete", rows: range(leaving) } });
  return true;
}

/**
 * @param table - A table.
 * @param tablePos - Its position.
 * @param row - Row index, or the row count.
 * @returns Position before that row, or at the end of the table's content.
 */
function rowStart(table: PMNode, tablePos: number, row: number): number {
  let pos = tablePos + 1;
  for (let index = 0; index < row; index++) pos += table.child(index).nodeSize;
  return pos;
}
