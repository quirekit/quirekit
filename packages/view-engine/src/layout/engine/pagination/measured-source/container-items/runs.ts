import type { QuireMeasuredItemRun, QuireMeasuredItemRuns } from "./types";

/**
 * Appends a run, merging it into the previous one when it continues the same origin.
 *
 * @param runs - Runs being built, in child order.
 * @param run - Run to append; a run without children is ignored.
 */
export function appendQuireMeasuredItemRun(runs: QuireMeasuredItemRun[], run: QuireMeasuredItemRun): void {
  if (run.childCount <= 0) return;
  const last = runs[runs.length - 1];
  if (last !== undefined && last.origin === run.origin && last.childStart + last.childCount === run.childStart
    && last.positionDelta === run.positionDelta && last.flowDelta === run.flowDelta && last.indexDelta === run.indexDelta) {
    runs[runs.length - 1] = { ...last, childCount: last.childCount + run.childCount };
    return;
  }
  runs.push(run);
}

/**
 * Indexes runs by the child and the item each one starts at.
 *
 * @param runs - Runs in child order.
 * @returns Runs with their starts.
 */
export function createQuireMeasuredItemRuns(runs: readonly QuireMeasuredItemRun[]): QuireMeasuredItemRuns {
  const childStarts = new Array<number>(runs.length + 1);
  const itemStarts = new Array<number>(runs.length + 1);
  let children = 0;
  let items = 0;
  for (let index = 0; index < runs.length; index += 1) {
    const run = runs[index]!;
    childStarts[index] = children;
    itemStarts[index] = items;
    children += run.childCount;
    items += countQuireMeasuredRunItems(run);
  }
  childStarts[runs.length] = children;
  itemStarts[runs.length] = items;
  return { runs, childStarts, itemStarts };
}

/**
 * @param run - Run of consecutive children.
 * @returns Number of measured items its children own.
 */
export function countQuireMeasuredRunItems(run: QuireMeasuredItemRun): number {
  return run.origin.offsets[run.childStart + run.childCount]! - run.origin.offsets[run.childStart]!;
}

/**
 * Finds the run that holds an index.
 *
 * @param starts - Start index of each run, followed by the total.
 * @param index - Child or item index below the total.
 * @returns Index of the last run starting at or before it.
 */
export function findQuireMeasuredItemRun(starts: readonly number[], index: number): number {
  let low = 0;
  let high = starts.length - 2;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (starts[middle]! <= index) low = middle;
    else high = middle - 1;
  }
  return low;
}

/**
 * Visits the parts of the runs that cover a child range, in child order.
 *
 * @param list - Runs of one container.
 * @param from - First child index.
 * @param to - Exclusive end child index.
 * @param visit - Receives a run, the offset of its first covered child and the covered count; returning false stops the visit.
 */
export function visitQuireMeasuredItemRuns(
  list: QuireMeasuredItemRuns,
  from: number,
  to: number,
  visit: (run: QuireMeasuredItemRun, offset: number, count: number) => boolean
): void {
  if (to <= from) return;
  for (let at = findQuireMeasuredItemRun(list.childStarts, from); at < list.runs.length && list.childStarts[at]! < to; at += 1) {
    const start = list.childStarts[at]!;
    const first = Math.max(from, start);
    const end = Math.min(to, start + list.runs[at]!.childCount);
    if (!visit(list.runs[at]!, first - start, end - first)) return;
  }
}

/**
 * Reads the flow bottom reached before a child, without generating an item.
 *
 * @param list - Runs of one container.
 * @param child - Child index; the child count reads the bottom of the whole container.
 * @returns Flow bottom of the last item ahead of the child that carries one, or null.
 */
export function readQuireMeasuredFlowBottomBefore(list: QuireMeasuredItemRuns, child: number): number | null {
  const bounded = Math.min(child, list.childStarts[list.runs.length]!);
  if (bounded <= 0) return null;
  // Start in the run of the child just ahead and walk back until an item carries a bottom.
  let at = findQuireMeasuredItemRun(list.childStarts, bounded - 1);
  let end = list.runs[at]!.childStart + bounded - list.childStarts[at]!;
  for (; at >= 0; at -= 1) {
    const run = list.runs[at]!;
    const first = run.origin.offsets[run.childStart]!;
    for (let index = run.origin.offsets[end]! - 1; index >= first; index -= 1) {
      const bottom = run.origin.items[index]!.flowBottom;
      if (bottom !== undefined) return bottom + run.flowDelta;
    }
    const previous = list.runs[at - 1];
    if (previous !== undefined) end = previous.childStart + previous.childCount;
  }
  return null;
}
