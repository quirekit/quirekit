import type { EditSegment } from "./myers";

/** Token-kind access for the balance check. */
export interface SlideInput {
  /** Content keys before. */
  readonly a: readonly string[];
  /** Content keys after. */
  readonly b: readonly string[];
  /** Window-relative starts where the editor changed content before, preferred for deletes. */
  readonly preferA?: readonly number[] | undefined;
  /** Window-relative starts where the editor changed content after, preferred for inserts. */
  readonly preferB?: readonly number[] | undefined;
}

/** Furthest slide considered in either direction. */
const MAX_SHIFT = 8192;
/** Upper bound of tokens scanned while testing candidate slides. */
const SCAN_BUDGET = 2_000_000;

/**
 * Merges adjacent segments of one kind, then slides every pure insert or
 * delete along equal content until its tokens open and close in balance.
 * A shortest edit script may cut an inserted table row as "close, close,
 * open, ...", which is the same linear change but cannot be expressed as a
 * local replacement in the tree; sliding keeps the change identical while
 * making it structural. Among equally valid slides, the one the editor's own
 * steps point at wins, so an empty row inserted between identical empty rows
 * keeps its position.
 *
 * @param segments - Edit script.
 * @param keys - Content keys of both sides.
 * @returns Script with balanced pure inserts and deletes where possible.
 */
export function slideSegments(segments: readonly EditSegment[], keys: SlideInput): EditSegment[] {
  const merged = joinSplitRuns(mergeSegments(segments), keys);
  for (let index = 0; index < merged.length; index++) {
    const segment = merged[index]!;
    if (segment.kind === "equal") continue;
    const before = merged[index - 1];
    const after = merged[index + 1];
    if ((before !== undefined && before.kind !== "equal") || (after !== undefined && after.kind !== "equal")) continue;
    const side = segment.kind === "insert" ? keys.b : keys.a;
    const start = segment.kind === "insert" ? segment.b : segment.a;
    const prefer = segment.kind === "insert" ? keys.preferB : keys.preferA;
    const shift = findShift(side, start, segment.length, before?.length ?? 0, after?.length ?? 0, prefer ?? []);
    if (shift === 0) continue;
    merged[index] = segment.kind === "insert" ? { ...segment, b: segment.b + shift } : { ...segment, a: segment.a + shift };
    if (before !== undefined) merged[index - 1] = { ...before, length: before.length + shift };
    else if (shift > 0) { merged.splice(index, 0, { kind: "equal", a: 0, b: 0, length: shift }); index++; }
    if (after !== undefined) merged[index + 1] = { ...after, a: after.a + shift, b: after.b + shift, length: after.length - shift };
  }
  return merged.filter((segment) => segment.length > 0);
}

/**
 * Chooses a slide for a run: balanced positions only, nearest to a preferred
 * start when the editor reported one, otherwise nearest to where it is.
 *
 * @param keys - Keys of the side holding the run.
 * @param start - Run start.
 * @param length - Run length.
 * @param room - Equal tokens available on the left.
 * @param roomRight - Equal tokens available on the right.
 * @param prefer - Preferred run starts.
 * @returns Signed shift, or 0 when nothing better is found.
 */
function findShift(keys: readonly string[], start: number, length: number, room: number, roomRight: number, prefer: readonly number[]): number {
  let right = 0;
  while (right < Math.min(roomRight, MAX_SHIFT) && keys[start + right] === keys[start + length + right]) right++;
  let left = 0;
  while (left < Math.min(room, MAX_SHIFT) && keys[start - 1 - left] === keys[start + length - 1 - left]) left++;
  if (left === 0 && right === 0) return 0;
  // Bulk edits report many starts; they are not about one ambiguous run, so only a few are used.
  const points = prefer.length > 64 ? [] : prefer;
  const target = (shift: number) => points.length === 0 ? Math.abs(shift) : Math.min(...points.map((at) => Math.abs(start + shift - at)));
  // Candidates nearest to the target are tested first until the scan budget runs out.
  const candidates: number[] = [];
  for (let shift = -left; shift <= right; shift++) candidates.push(shift);
  candidates.sort((x, y) => target(x) - target(y) || Math.abs(x) - Math.abs(y));
  let budget = SCAN_BUDGET;
  for (const shift of candidates) {
    if ((budget -= length) < 0) break;
    if (balanced(keys, start + shift, length)) return shift;
  }
  // A run of only closes or only opens, such as a wrapper's boundary, goes outside the identical boundaries next to it,
  // so content others insert at the edge of the wrapped node stays inside that node.
  const run = keys.slice(start, start + length);
  if (run.every((key) => key === "x")) return right;
  if (run.every((key) => key[0] === "o")) return -left;
  return 0;
}

/** Longest equal run between two pieces of one edit that may be folded into it. */
const FOLD = 4;

/**
 * Folds an insert or delete that a shortest edit script cut in two around a
 * few equal tokens, such as a cell added at the end of a row written as
 * "open, open, keep a close, close, close", back into one balanced run when
 * the same change can be written that way.
 *
 * @param segments - Merged edit script.
 * @param keys - Content keys of both sides.
 * @returns Script with such pairs folded.
 */
function joinSplitRuns(segments: EditSegment[], keys: SlideInput): EditSegment[] {
  for (let index = 0; index + 2 < segments.length; index++) {
    const [first, middle, last] = [segments[index]!, segments[index + 1]!, segments[index + 2]!];
    if (middle.kind !== "equal" || middle.length > FOLD || first.kind === "equal" || first.kind !== last.kind) continue;
    const inserting = first.kind === "insert";
    const side = inserting ? keys.b : keys.a, other = inserting ? keys.a : keys.b;
    const start = inserting ? (first as { b: number }).b : (first as { a: number }).a;
    const total = first.length + last.length;
    const equalAt = inserting ? middle.a : middle.b;
    if (balanced(side, start, first.length) && balanced(side, start + first.length + middle.length, last.length)) continue;
    const matches = (at: number) => Array.from({ length: middle.length }, (_, j) => side[at + j] === other[equalAt + j]).every(Boolean);
    // The equal tokens either follow the folded run or precede it.
    const after = balanced(side, start, total) && matches(start + total);
    const before = !after && matches(start) && balanced(side, start + middle.length, total);
    if (!after && !before) continue;
    const runAt = after ? start : start + middle.length, keptAt = after ? start + total : start;
    const run: EditSegment = inserting ? { kind: "insert", b: runAt, length: total } : { kind: "delete", a: runAt, length: total };
    const kept: EditSegment = inserting ? { kind: "equal", a: middle.a, b: keptAt, length: middle.length } : { kind: "equal", a: keptAt, b: middle.b, length: middle.length };
    segments.splice(index, 3, ...(after ? [run, kept] : [kept, run]));
  }
  return mergeSegments(segments);
}

/**
 * Tells whether a run of keys opens and closes in balance.
 *
 * @param keys - Keys.
 * @param start - Run start.
 * @param length - Run length.
 * @returns Whether depth never drops below zero and ends at zero.
 */
function balanced(keys: readonly string[], start: number, length: number): boolean {
  let depth = 0;
  for (let i = start; i < start + length; i++) {
    const key = keys[i]!;
    if (key[0] === "o") depth++;
    else if (key === "x" && --depth < 0) return false;
  }
  return depth === 0;
}

/**
 * Joins adjacent segments of the same kind.
 *
 * @param segments - Edit script.
 * @returns New list.
 */
function mergeSegments(segments: readonly EditSegment[]): EditSegment[] {
  const out: EditSegment[] = [];
  for (const segment of segments) {
    const last = out[out.length - 1];
    if (last !== undefined && last.kind === segment.kind) out[out.length - 1] = { ...last, length: last.length + segment.length } as EditSegment;
    else out.push(segment);
  }
  return out;
}
