import { WorkbookError } from "../../model/error";
import { workbookTransactionCellLimit } from "../../model/range";
import { workbookAxisLength } from "../../structure/map";
import type { WorkbookAxisSpan, WorkbookAxisSplice } from "../../structure/types";
import { maximumWorkbookOutlineDepth, workbookOutlineGroups, workbookOutlineHidden, workbookOutlineKey, workbookOutlineTopology } from "./model";
import { appendWorkbookOutlineLevel, unionWorkbookOutlineSpans } from "./spans";
import type { WorkbookAxisOutline, WorkbookOutlineAction, WorkbookOutlineLevel } from "./types";

/** @param original - Old exact levels. @param span - Positioned group edit. @param delta - Depth to add.
 * @returns Exact levels after changing the selection by one. */
function adjustLevels(original: readonly WorkbookOutlineLevel[], span: WorkbookAxisSpan, delta: number): WorkbookOutlineLevel[] {
  const result: WorkbookOutlineLevel[] = [];
  let cursor = span.first;
  for (const part of original) {
    if (part.last < span.first) { appendWorkbookOutlineLevel(result, part); continue; }
    if (part.first > span.last) {
      if (cursor <= span.last) appendWorkbookOutlineLevel(result, { first: cursor, last: span.last, level: Math.max(0, delta) });
      cursor = span.last + 1;
      appendWorkbookOutlineLevel(result, part);
      continue;
    }
    const level = part.level + delta;
    if (level > maximumWorkbookOutlineDepth) throw new WorkbookError("resource-limit", "Worksheet outlines support up to seven detail levels.");
    if (part.first < span.first) appendWorkbookOutlineLevel(result, { ...part, last: span.first - 1 });
    appendWorkbookOutlineLevel(result, { first: cursor, last: part.first - 1, level: Math.max(0, delta) });
    const end = Math.min(span.last, part.last);
    appendWorkbookOutlineLevel(result, { first: Math.max(span.first, part.first), last: end, level });
    cursor = end + 1;
    if (part.last > span.last) appendWorkbookOutlineLevel(result, { ...part, first: cursor });
  }
  if (cursor <= span.last) appendWorkbookOutlineLevel(result, { first: cursor, last: span.last, level: Math.max(0, delta) });
  return result;
}

/** @param spans - Disjoint intervals. @returns Positions that would require a native outline record when saved. */
function positionCount(spans: readonly WorkbookAxisSpan[]): number {
  return spans.reduce((count, { first, last }) => count + last - first + 1, 0);
}

/** @param axis - Worksheet axis. @param before - Previously published state. @param target - Command-selected interval.
 * @param action - Requested group or display operation. @returns Proposed state before validating permissions. */
export function editWorkbookAxisOutline(axis: WorkbookAxisSplice["axis"], before: WorkbookAxisOutline | undefined,
  target: WorkbookAxisSpan, action: WorkbookOutlineAction): WorkbookAxisOutline {
  const previous = before ?? { summaryBefore: true, levels: [], collapsed: [] };
  if (action.kind === "group" || action.kind === "ungroup") {
    const delta = action.kind === "group" ? 1 : -1;
    const levels = adjustLevels(previous.levels, target, delta);
    if (positionCount(levels) > Math.max(workbookTransactionCellLimit, positionCount(previous.levels))) {
      throw new WorkbookError("resource-limit", "Too many positions in the worksheet outline.");
    }
    // Preserve each remaining fold at the matching depth after a whole-group edit.
    const retained = new Set(previous.collapsed.map(group =>
      workbookOutlineKey(group.first >= target.first && group.last <= target.last ? { ...group, level: group.level + delta } : group)));
    return { ...previous, levels, collapsed: workbookOutlineTopology(levels).filter(group => retained.has(workbookOutlineKey(group))) };
  }
  const topology = workbookOutlineTopology(previous.levels);
  let collapsed: readonly WorkbookOutlineLevel[];
  if (action.kind === "show-level") {
    collapsed = topology.filter(group => group.level >= action.level);
  } else {
    const key = workbookOutlineKey({ ...target, level: action.level });
    const group = topology.find(entry => workbookOutlineKey(entry) === key);
    if (!group) throw new WorkbookError("stale-revision", "This outline group has changed.");
    const folded = new Set(previous.collapsed.map(workbookOutlineKey));
    if (action.collapsed) folded.add(key);
    else folded.delete(key);
    collapsed = topology.filter(entry => folded.has(workbookOutlineKey(entry)));
  }
  const next = { ...previous, collapsed };
  if (positionCount(workbookOutlineHidden(next)) === workbookAxisLength(axis)) {
    throw new WorkbookError("invalid-input", "Keep at least one row or column outside the fold.");
  }
  return next;
}

/** @param before - Previous group model. @param after - Proposed group model.
 * @returns Whole-axis positions whose group depth, boundary or fold membership changes. */
export function workbookOutlineScopes(before: WorkbookAxisOutline | undefined, after: WorkbookAxisOutline | undefined): WorkbookAxisSpan[] {
  const groups = new Map(workbookOutlineGroups(before).map(group => [workbookOutlineKey(group), group]));
  const affected: WorkbookAxisSpan[] = [];
  for (const group of workbookOutlineGroups(after)) {
    const key = workbookOutlineKey(group);
    if (groups.get(key)?.collapsed !== group.collapsed) affected.push(group);
    groups.delete(key);
  }
  return unionWorkbookOutlineSpans([...affected, ...groups.values()]);
}
