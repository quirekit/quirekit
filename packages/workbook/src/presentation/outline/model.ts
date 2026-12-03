import { WorkbookError } from "../../model/error";
import { workbookAxisLength } from "../../structure/map";
import type { WorkbookAxisSpan, WorkbookAxisSplice } from "../../structure/types";
import { appendWorkbookOutlineLevel, unionWorkbookOutlineSpans, workbookOutlineSpanAt } from "./spans";
import type { WorkbookAxisOutline, WorkbookOutlineGroup, WorkbookOutlineLevel, WorkbookWorksheetOutline } from "./types";

export const maximumWorkbookOutlineDepth = 7;
const emptyGroups: readonly WorkbookOutlineGroup[] = Object.freeze([]);
const emptySpans: readonly WorkbookAxisSpan[] = Object.freeze([]);
const groupIndex = new WeakMap<WorkbookAxisOutline, readonly WorkbookOutlineGroup[]>();
const hiddenIndex = new WeakMap<WorkbookAxisOutline, readonly WorkbookAxisSpan[]>();

/** @param group - One closed group interval. @returns Identity at this depth and exact coordinates. */
export function workbookOutlineKey({ first, last, level }: WorkbookOutlineLevel): string {
  return `${level}:${first}:${last}`;
}

/** @param levels - Ordered intervals of exact depth. @returns Contiguous groups ordered by depth and then position. */
export function workbookOutlineTopology(levels: readonly WorkbookOutlineLevel[]): WorkbookOutlineLevel[] {
  const starts: number[] = [];
  const groups: WorkbookOutlineLevel[][] = Array.from({ length: maximumWorkbookOutlineDepth }, () => []);
  let end = -1;

  /** @param depth - Detail depth that remains open across this edge. */
  function close(depth: number): void {
    while (starts.length > depth) {
      const index = starts.length - 1;
      groups[index]!.push({ first: starts.pop()!, last: end, level: index + 1 });
    }
  }

  // At a level decrease, finish the deepest groups before inheriting the shallower intervals.
  for (const { first, last, level } of levels) {
    close(first === end + 1 ? level : 0);
    while (starts.length < level) starts.push(first);
    end = last;
  }
  close(0);
  return groups.flat();
}

/** @param axis - Immutable outline of one sheet axis. @returns Its indexed groups including fold state. */
export function workbookOutlineGroups(axis: WorkbookAxisOutline | undefined): readonly WorkbookOutlineGroup[] {
  if (!axis) return emptyGroups;
  let groups = groupIndex.get(axis);
  if (!groups) {
    const folded = new Set(axis.collapsed.map(workbookOutlineKey));
    groups = Object.freeze(workbookOutlineTopology(axis.levels).map(group =>
      Object.freeze({ ...group, collapsed: folded.has(workbookOutlineKey(group)) })));
    groupIndex.set(axis, groups);
  }
  return groups;
}

/** @param axis - Immutable outline of one sheet axis. @returns Folded positions with deeper overlaps merged. */
export function workbookOutlineHidden(axis: WorkbookAxisOutline | undefined): readonly WorkbookAxisSpan[] {
  if (!axis?.collapsed.length) return emptySpans;
  let spans = hiddenIndex.get(axis);
  if (!spans) {
    spans = Object.freeze(unionWorkbookOutlineSpans(axis.collapsed).map(span => Object.freeze(span)));
    hiddenIndex.set(axis, spans);
  }
  return spans;
}

/** @param axis - Outline on the queried axis. @param index - Zero-based position. @returns Whether a fold conceals the position. */
export function workbookOutlineHides(axis: WorkbookAxisOutline | undefined, index: number): boolean {
  return workbookOutlineSpanAt(workbookOutlineHidden(axis), index) !== undefined;
}

/** @param axis - Physical worksheet axis. @param outline - Untrusted checkpoint state.
 * @returns Validated canonical outline with all mutable inputs detached. */
function copyAxis(axis: WorkbookAxisSplice["axis"], outline: WorkbookAxisOutline | undefined): WorkbookAxisOutline | undefined {
  if (outline === undefined) return;
  if (!outline || typeof outline.summaryBefore !== "boolean" || !Array.isArray(outline.levels) || !Array.isArray(outline.collapsed)) {
    throw new WorkbookError("invalid-input", "Invalid worksheet outline.");
  }
  const levels: WorkbookOutlineLevel[] = [];
  let end = -1;
  for (const { first, last, level } of outline.levels) {
    if (!Number.isSafeInteger(first) || first <= end || !Number.isSafeInteger(last) || last < first || last >= workbookAxisLength(axis)
      || !Number.isInteger(level) || level <= 0 || level > maximumWorkbookOutlineDepth) {
      throw new WorkbookError("invalid-input", "Invalid worksheet outline levels.");
    }
    appendWorkbookOutlineLevel(levels, { first, last, level });
    end = last;
  }
  const folds = new Set(outline.collapsed.map(workbookOutlineKey));
  const collapsed = workbookOutlineTopology(levels).filter(group => folds.delete(workbookOutlineKey(group)));
  if (folds.size || collapsed.length !== outline.collapsed.length) throw new WorkbookError("invalid-input", "Invalid folded worksheet group.");
  if (!levels.length && outline.summaryBefore) return;
  return Object.freeze({
    summaryBefore: outline.summaryBefore, levels: Object.freeze(levels.map(span => Object.freeze(span))),
    collapsed: Object.freeze(collapsed.map(group => Object.freeze(group)))
  });
}

/** @param outline - Untrusted outline, or omitted for an ordinary worksheet. @returns The detached canonical outline, if needed. */
export function copyWorkbookOutline(outline: WorkbookWorksheetOutline | undefined): WorkbookWorksheetOutline | undefined {
  if (outline === undefined) return;
  if (!outline || typeof outline !== "object") throw new WorkbookError("invalid-input", "Invalid worksheet outline.");
  const row = copyAxis("row", outline.row), column = copyAxis("column", outline.column);
  return row || column ? Object.freeze({ ...(row && { row }), ...(column && { column }) }) : undefined;
}

/** @param first - Earlier positions. @param second - Later positions. @returns Whether the ranges and optional depths agree. */
function sameSpans(first: readonly WorkbookAxisSpan[], second: readonly WorkbookAxisSpan[]): boolean {
  return first === second || first.length === second.length && first.every((span, index) => {
    const other = second[index]!;
    return span.first === other.first && span.last === other.last && (span as Partial<WorkbookOutlineLevel>).level === (other as Partial<WorkbookOutlineLevel>).level;
  });
}

/** @param before - Earlier outline. @param after - Later outline. @returns Whether depth and fold state agree. */
export function sameWorkbookAxisOutline(before: WorkbookAxisOutline | undefined, after: WorkbookAxisOutline | undefined): boolean {
  return before === after || !!before && !!after && before.summaryBefore === after.summaryBefore
    && sameSpans(before.levels, after.levels) && sameSpans(before.collapsed, after.collapsed);
}

/** @param before - Earlier axis. @param after - Later axis. @returns Whether their folded visibility masks agree. */
export function sameWorkbookOutlineVisibility(before: WorkbookAxisOutline | undefined, after: WorkbookAxisOutline | undefined): boolean {
  return before === after || sameSpans(workbookOutlineHidden(before), workbookOutlineHidden(after));
}
