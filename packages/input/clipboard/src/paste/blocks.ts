import { Fragment, Selection, Slice, TextSelection, type Transaction } from "@quirekit/pm";

/**
 * Pastes content that starts with a whole block, such as a table, at the start of a paragraph that keeps text: the
 * block goes before the paragraph, as in Word, rather than leaving an empty paragraph above it.
 *
 * @param tr - Paste transaction, its selection where the content goes.
 * @param slice - Content to paste.
 * @returns Whether the paste was such a one and is made.
 */
export function replaceSelectionWithBlocks(tr: Transaction, slice: Slice): boolean {
  const { selection } = tr, first = slice.content.firstChild;
  if (!(selection instanceof TextSelection) || slice.openStart > 0 || first?.isBlock !== true || first.isTextblock) return false;
  const { $from, $to } = selection;
  if ($from.parentOffset > 0 || !$from.sameParent($to) || $to.parentOffset === $to.parent.content.size || $from.depth === 0) return false;
  // Text the content ends with goes into the paragraph; all before it goes above.
  const last = slice.openEnd > 0 ? slice.content.lastChild! : null;
  const above = last === null ? slice.content : slice.content.cut(0, slice.content.size - last.nodeSize);
  const index = $from.index(-1);
  if (above.size === 0 || !$from.node(-1).canReplace(index, index, above)) return false;
  if (last !== null) tr.replace($from.pos, $to.pos, new Slice(Fragment.from(last), slice.openEnd, slice.openEnd));
  else if (!selection.empty) tr.delete($from.pos, $to.pos);
  tr.insert($from.before(), above);
  tr.setSelection(Selection.near(tr.doc.resolve(tr.mapping.map($to.pos)), 1));
  return true;
}
