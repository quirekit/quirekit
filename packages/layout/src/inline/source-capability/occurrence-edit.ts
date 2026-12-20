import { quireOccurrencePositionKey } from "./registry";
import type { QuireOccurrenceTextEdit } from "./types";

const positionKey = /^position:(\d+)$/u;

/**
 * Moves candidate text across one text edit.
 *
 * Anchor ids do not change with a text edit, while position keys move with
 * the text after the edit; a source inside deleted text has no key after it.
 *
 * @param values - Candidate text keyed for the document before the edit.
 * @param edit - The edit, with its start in positions of the document after it.
 * @returns The same text keyed for the document after the edit.
 */
export function mapQuireOccurrenceTextAcrossEdit(
  values: ReadonlyMap<string, string>,
  edit: QuireOccurrenceTextEdit
): ReadonlyMap<string, string> {
  const mapped = new Map<string, string>();
  for (const [id, text] of values) {
    const match = positionKey.exec(id);
    const position = match === null ? undefined : Number(match[1]);
    if (position === undefined || position < edit.from) mapped.set(id, text);
    else if (position >= edit.from + edit.deleted) mapped.set(quireOccurrencePositionKey(position + edit.inserted - edit.deleted), text);
  }
  return mapped;
}
