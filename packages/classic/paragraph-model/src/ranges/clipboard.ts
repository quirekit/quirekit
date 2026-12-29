import { Fragment, Slice, type Node as PMNode, type Selection } from "@quirekit/pm";
import type { WordRangeSpec } from "./types";

/** An end of a range that goes along with its text. */
interface RangeEnd {
  /** Position before it in the document. */
  readonly pos: number;
  /** Which end it is. */
  readonly end: "start" | "end";
  /** What both ends have in common. */
  readonly key: string;
}

/**
 * Takes along the ends of ranges whose text is all selected. The ends take no room, so a selection made with the
 * keyboard or by a double click may lie between them.
 *
 * @param slice - Copied slice.
 * @param selection - Selection it was copied from.
 * @returns Slice reaching to the ends just outside the selection, or the given one.
 */
export function reachWordRangeEnds(slice: Slice, selection: Selection): Slice {
  const { from, to, empty, $from, $to } = selection;
  if (empty || !$from.parent.inlineContent || !$to.parent.inlineContent || !slice.eq(selection.content())) return slice;
  const doc = $from.doc, before = collectEndsBeside(doc, from, -1), after = collectEndsBeside(doc, to, 1);
  if (before.length + after.length === 0) return slice;
  const inside: RangeEnd[] = [];
  doc.nodesBetween(from, to, (node, pos) => { if (pos >= from) inside.push(...readEnd(node, pos)); });
  // An end is reached for only when its other end is in the selection or just past the other side of it.
  const starts = before.filter(({ end, key }) => end === "start" && [...inside, ...after].some(other => other.key === key && other.end === "end"));
  const ends = after.filter(({ end, key }) => end === "end" && [...before, ...inside].some(other => other.key === key && other.end === "start"));
  if (starts.length + ends.length === 0) return slice;
  return doc.slice(Math.min(from, ...starts.map(({ pos }) => pos)), Math.max(to, ...ends.map(({ pos }) => pos + 1)));
}

/**
 * @param doc - Document.
 * @param from - Position in text.
 * @param direction - Side to look at.
 * @returns The ends directly there that go along with their text.
 */
function collectEndsBeside(doc: PMNode, from: number, direction: 1 | -1): readonly RangeEnd[] {
  const ends: RangeEnd[] = [];
  for (let pos = from; ; pos += direction) {
    const place = doc.resolve(pos), node = direction === 1 ? place.nodeAfter : place.nodeBefore;
    if (!node || readRange(node) === undefined) return ends;
    ends.push(...readEnd(node, direction === 1 ? pos : pos - 1));
  }
}

/** @param node - Any node. @param pos - Its position. @returns The end it is, if it is one that goes along with its text. */
function readEnd(node: PMNode, pos: number): RangeEnd[] {
  const range = readRange(node);
  return range?.along && !isPlace(node, range) ? [{ pos, end: range.end, key: rangeKey(node, range) }] : [];
}

/**
 * Leaves out the ends of ranges that a slice does not have whole.
 *
 * @param slice - Copied or pasted slice.
 * @param copied - Whether it is a copy, which ranges that stay with their document are left out of as well.
 * @returns Slice holding both ends of every range in it.
 */
export function keepWholeWordRanges(slice: Slice, copied = false): Slice {
  const whole = collectWholeRanges(slice.content);
  let changed = false;
  /** @param node - Node of the slice. @returns Whether it stays. */
  function stays(node: PMNode): boolean {
    const range = readRange(node);
    const kept = range === undefined || (!(copied && range.moves === false) && (isPlace(node, range) || whole.has(rangeKey(node, range))));
    changed ||= !kept;
    return kept;
  }
  /** @param fragment - Content at any depth. @returns The same content without broken ranges. */
  function filter(fragment: Fragment): Fragment {
    const nodes: PMNode[] = [];
    fragment.forEach(node => { if (stays(node)) nodes.push(node.isLeaf ? node : node.copy(filter(node.content))); });
    return Fragment.fromArray(nodes);
  }
  const content = filter(slice.content);
  return changed ? new Slice(content, slice.openStart, slice.openEnd) : slice;
}

/**
 * Finds the ranges that have each of their ends once, the start first.
 *
 * @param content - Content of a slice.
 * @returns Keys of the whole ranges.
 */
function collectWholeRanges(content: Fragment): ReadonlySet<string> {
  const ends = new Map<string, string>();
  content.descendants(node => {
    const range = readRange(node);
    if (range !== undefined && !isPlace(node, range)) ends.set(rangeKey(node, range), `${ends.get(rangeKey(node, range)) ?? ""}${range.end};`);
  });
  return new Set([...ends].flatMap(([key, order]) => order === "start;end;" ? [key] : []));
}

/** @param node - Any node. @returns The range it marks an end of. */
function readRange(node: PMNode): WordRangeSpec | undefined {
  return node.type.spec.wordRange as WordRangeSpec | undefined;
}

/** @param node - End of a range. @param range - Its declaration. @returns Whether it stands alone for a place. */
function isPlace(node: PMNode, range: WordRangeSpec): boolean {
  return range.place !== undefined && node.attrs[range.place] === true;
}

/** @param node - End of a range. @param range - Its declaration. @returns What both ends have in common. */
function rangeKey(node: PMNode, range: WordRangeSpec): string {
  return `${range.kind}:${String(node.attrs.id)}`;
}
