import type { QuireChildSpan, QuireChildSpanList, QuireChildSpanMatch } from "./types";

/**
 * Adjacent unmerged stable runs tolerated before they are rebuilt into one.
 *
 * Walking the runs costs little, while a rebuild places every child of the
 * fragmented runs again and leaves each with a second set of products, so the
 * limit is high enough to make rebuilds rare.
 */
const maxStableSpanSeams = 2048;

/**
 * Appends a run, merging it into the previous one when both continue the same origin array.
 *
 * @param spans - Runs being built, in child order.
 * @param span - Run to append; a run without children is ignored.
 */
export function appendQuireChildSpan<Item>(spans: QuireChildSpan<Item>[], span: QuireChildSpan<Item>): void {
  if (span.count <= 0) return;
  const last = spans[spans.length - 1];
  if (last !== undefined && last.source === span.source && last.stable === span.stable
    && last.positionDelta === span.positionDelta && last.flowDelta === span.flowDelta
    && last.indexDelta === span.indexDelta && last.sourceStart + last.count === span.sourceStart) {
    spans[spans.length - 1] = { ...last, count: last.count + span.count };
    return;
  }
  spans.push(span);
}

/**
 * Rebuilds fragmented stable runs into single runs over fresh origin arrays.
 *
 * Every edit of another paragraph splits a stable run in two. Once the seams
 * between adjacent stable runs pass the limit, each group of adjacent stable
 * runs is placed once and becomes one run, so the run count stays bounded by
 * the number of dependent children.
 *
 * @param spans - Merged runs in child order.
 * @param place - Places one child of a run, given its offset in the run and its child index, at its current position.
 * @returns The same runs, or compacted runs when the seam limit was passed.
 */
export function compactQuireChildSpans<Item>(
  spans: readonly QuireChildSpan<Item>[],
  place: (span: QuireChildSpan<Item>, offset: number, index: number) => Item
): readonly QuireChildSpan<Item>[] {
  let seams = 0;
  for (let index = 1; index < spans.length; index += 1) {
    if (spans[index]!.stable && spans[index - 1]!.stable) seams += 1;
  }
  if (seams <= maxStableSpanSeams) return spans;

  const compacted: QuireChildSpan<Item>[] = [];
  let child = 0;
  for (let index = 0; index < spans.length;) {
    const span = spans[index]!;
    let end = index + 1;
    while (span.stable && end < spans.length && spans[end]!.stable) end += 1;
    if (end === index + 1) {
      compacted.push(span);
      child += span.count;
    } else {
      const source: Item[] = [];
      for (let at = index; at < end; at += 1) {
        for (let offset = 0; offset < spans[at]!.count; offset += 1, child += 1) {
          source.push(place(spans[at]!, offset, child));
        }
      }
      compacted.push({
        source, sourceStart: 0, count: source.length, positionDelta: 0, flowDelta: 0, indexDelta: 0, stable: true
      });
    }
    index = end;
  }
  return compacted;
}

/** Stable runs of one origin array in a list, in list order. */
interface OriginRuns<Item> {
  /** Runs of the origin array. */
  readonly runs: { readonly span: QuireChildSpan<Item>; readonly start: number }[];
  /** First run that can still overlap the current list's remaining runs. */
  cursor: number;
}

/**
 * Finds the child ranges two lists hold as the same stable origin objects.
 *
 * The objects may sit at another index than before: children inserted or
 * removed ahead of them move the ranges that follow. Products derived from the
 * previous list's children, such as placed boxes, stay valid for those ranges
 * once moved by the reported deltas and by the index difference.
 *
 * Both lists keep the objects of one origin array in their original order, so
 * the runs of an origin array are merged in one pass. A list that broke the
 * order would only lose matches.
 *
 * @param current - Children of the current frame.
 * @param previous - Children of the previous frame.
 * @returns Matching ranges in current child order; ranges adjacent in both lists with one delta are merged.
 */
export function matchQuireChildSpans<Item>(
  current: QuireChildSpanList<Item>,
  previous: QuireChildSpanList<Item>
): readonly QuireChildSpanMatch[] {
  // Phase 1: index the previous list's stable runs by origin array.
  const origins = new Map<readonly Item[], OriginRuns<Item>>();
  let start = 0;
  for (const span of previous.spans) {
    if (span.stable) {
      let origin = origins.get(span.source);
      if (origin === undefined) origins.set(span.source, origin = { runs: [], cursor: 0 });
      origin.runs.push({ span, start });
    }
    start += span.count;
  }

  // Phase 2: walk the current runs and intersect each with the previous runs of its origin array.
  const matches: QuireChildSpanMatch[] = [];
  start = 0;
  for (const ours of current.spans) {
    const origin = ours.stable ? origins.get(ours.source) : undefined;
    if (origin !== undefined) {
      const oursEnd = ours.sourceStart + ours.count;
      while (origin.cursor < origin.runs.length) {
        const { span: theirs, start: theirStart } = origin.runs[origin.cursor]!;
        const theirsEnd = theirs.sourceStart + theirs.count;
        const from = Math.max(ours.sourceStart, theirs.sourceStart);
        const to = Math.min(oursEnd, theirsEnd);
        if (from < to) {
          appendMatch(matches, {
            start: start + from - ours.sourceStart,
            end: start + to - ours.sourceStart,
            previousStart: theirStart + from - theirs.sourceStart,
            positionDelta: ours.positionDelta - theirs.positionDelta,
            flowDelta: ours.flowDelta - theirs.flowDelta
          });
        }
        // A previous run reaching past this run may still overlap the next one.
        if (theirsEnd > oursEnd) break;
        origin.cursor += 1;
      }
    }
    start += ours.count;
  }
  return matches;
}

/**
 * @param matches - Matches being built.
 * @param match - Next match; merged into the last one when both continue it with the same deltas.
 */
function appendMatch(matches: QuireChildSpanMatch[], match: QuireChildSpanMatch): void {
  const last = matches[matches.length - 1];
  if (last !== undefined && last.end === match.start
    && last.previousStart + last.end - last.start === match.previousStart
    && last.positionDelta === match.positionDelta && last.flowDelta === match.flowDelta) {
    matches[matches.length - 1] = { ...last, end: match.end };
    return;
  }
  matches.push(match);
}
