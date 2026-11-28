import type { Mark, Node } from "@quirekit/pm-model";
import type { Transaction } from "@quirekit/pm-state";
import { AttributeStep } from "./attribute-step";
import { MarkRuns } from "./mark-runs";
import type { MarkRange } from "./types";


/** Changes in one range above which a single attribute step replaces them. */
const BATCH = 32;

/**
 * Brings node attributes and marks in `[from, to)` to the target document.
 * Positions do not move: only attribute and mark steps are added. Many
 * changes become one attribute step over the whole children of the range's
 * common parent, so a document-wide format change stays one linear step.
 *
 * @param tr - Transaction whose current document matches `target` in token content up to `safeEnd`.
 * @param target - Target document.
 * @param from - Range start.
 * @param to - Range end.
 * @param safeEnd - Where the current document stops matching the target's structure (the next insert or delete).
 */
export function projectAttributes(tr: Transaction, target: Node, from: number, to: number, safeEnd = to): void {
  const current = tr.doc;
  const nodeSteps: Array<() => void> = [];
  // Type changes run after mark removals. Each first drops the marks the new type does not allow, which
  // moves no position; content the new type cannot hold leaves the step out, so the projection is inexact.
  const typeSteps: Array<() => void> = [];
  current.nodesBetween(from, to, (node, pos) => {
    if (node.isText || pos < from) return true;
    const wanted = target.nodeAt(pos);
    if (wanted === null) return true;
    if (wanted.type !== node.type) {
      typeSteps.push(() => {
        tr.doc.nodeAt(pos)!.forEach((child, offset) => {
          const start = pos + 1 + offset;
          for (const mark of child.marks) if (!wanted.type.allowsMarkType(mark.type)) tr.removeMark(start, start + child.nodeSize, mark.type);
        });
        if (wanted.type.validContent(tr.doc.nodeAt(pos)!.content)) tr.setNodeMarkup(pos, wanted.type, wanted.attrs, wanted.marks);
      });
      return true;
    }
    for (const [key, value] of Object.entries(wanted.attrs)) {
      if (attrText(node.attrs[key]) !== attrText(value)) nodeSteps.push(() => tr.setNodeAttribute(pos, key, value));
    }
    if (node.isInline && !node.isText) {
      for (const mark of node.marks) if (!mark.isInSet(wanted.marks)) nodeSteps.push(() => tr.removeNodeMark(pos, mark));
      for (const mark of wanted.marks) if (!mark.isInSet(node.marks)) nodeSteps.push(() => tr.addNodeMark(pos, mark));
    }
    return true;
  });
  const after = textRanges(target, from, to);
  const segments = intersect(textRanges(current, from, to), after);
  if (nodeSteps.length + typeSteps.length + segments.length > BATCH) {
    const $from = current.resolve(from);
    const depth = $from.sharedDepth(to);
    const start = $from.posAtIndex($from.index(depth), depth);
    const end = $from.posAtIndex(current.resolve(to).indexAfter(depth), depth);
    // Content before `from` already matches the target; after `safeEnd` it does not yet.
    if (end > start && end <= safeEnd) {
      tr.step(new AttributeStep(start, end, target.slice(start, end)));
      return;
    }
  }
  for (const step of nodeSteps) step();
  // One step per mark over each run of segments it changes; inline objects in a gap must agree too.
  const covered = [...after, ...inlineObjects(target, from, to)].sort((a, b) => a.from - b.from);
  const removals = new MarkRuns(covered, false);
  const additions = new MarkRuns(covered, true);
  for (const [start, end, had, want] of segments) {
    for (const mark of had) if (!mark.isInSet(want)) removals.add(mark, start, end);
    for (const mark of want) if (!mark.isInSet(had)) additions.add(mark, start, end);
  }
  for (const [mark, start, end] of removals.runs()) tr.removeMark(start, end, mark);
  for (const step of typeSteps) step();
  for (const [mark, start, end] of additions.runs()) tr.addMark(start, end, mark);
}

/**
 * Lists the inline nodes other than text in a document window with their marks.
 *
 * @param doc - Document.
 * @param from - Window start.
 * @param to - Window end.
 * @returns Node ranges in document order.
 */
function inlineObjects(doc: Node, from: number, to: number): MarkRange[] {
  const ranges: MarkRange[] = [];
  doc.nodesBetween(from, to, (node, pos) => {
    if (node.isInline && !node.isText) ranges.push({ from: pos, to: pos + node.nodeSize, marks: node.marks });
    return true;
  });
  return ranges;
}

/**
 * Lists the text ranges of a document window with their marks.
 *
 * @param doc - Document.
 * @param from - Window start.
 * @param to - Window end.
 * @returns Ranges in document order.
 */
function textRanges(doc: Node, from: number, to: number): MarkRange[] {
  const ranges: MarkRange[] = [];
  doc.nodesBetween(from, to, (node, pos) => {
    if (node.isText) ranges.push({ from: Math.max(pos, from), to: Math.min(pos + node.nodeSize, to), marks: node.marks });
    return !node.isText;
  });
  return ranges;
}

/**
 * Pairs two range lists over the same text positions.
 *
 * @param left - Current ranges.
 * @param right - Target ranges over the same positions.
 * @returns Segments whose mark sets differ, as [from, to, current, target].
 */
function intersect(left: MarkRange[], right: MarkRange[]): Array<[number, number, readonly Mark[], readonly Mark[]]> {
  const out: Array<[number, number, readonly Mark[], readonly Mark[]]> = [];
  let j = 0;
  for (const range of left) {
    while (j < right.length && right[j]!.to <= range.from) j++;
    for (let k = j; k < right.length && right[k]!.from < range.to; k++) {
      const other = right[k]!;
      const start = Math.max(range.from, other.from);
      const end = Math.min(range.to, other.to);
      if (end > start && !sameSet(range.marks, other.marks)) out.push([start, end, range.marks, other.marks]);
    }
  }
  return out;
}

/**
 * Compares two mark sets.
 *
 * @param left - First set.
 * @param right - Second set.
 * @returns Whether they hold equal marks.
 */
function sameSet(left: readonly Mark[], right: readonly Mark[]): boolean {
  return left.length === right.length && left.every((mark) => mark.isInSet(right));
}

/**
 * Serializes an attribute value so that a field holding `undefined` differs
 * from a missing field, as node equality tells them apart.
 *
 * @param value - Attribute value.
 * @returns Comparable text.
 */
function attrText(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) => inner === undefined ? "\u0000u" : inner) ?? "\u0000u";
}
