import { WorkbookError } from "../../model/error";
import { mapWorkbookAxisSpan, workbookAxisLength } from "../../structure/map";
import type { WorkbookAxisSplice } from "../../structure/types";
import { workbookOutlineGroups, workbookOutlineKey, workbookOutlineTopology } from "./model";
import { appendWorkbookOutlineLevel } from "./spans";
import type { WorkbookAxisOutline, WorkbookOutlineLevel } from "./types";

/** @param outline - Published axis layout. @param splice - Ordered structural edit.
 * @returns Relocated levels and surviving fold boundaries. */
export function relocateWorkbookAxisOutline(outline: WorkbookAxisOutline | undefined, splice: WorkbookAxisSplice): WorkbookAxisOutline | undefined {
  const last = outline?.levels.at(-1)?.last;
  if (!outline || last === undefined || last < splice.index) return outline;
  if (splice.kind === "insert" && last >= workbookAxisLength(splice.axis) - splice.count) {
    throw new WorkbookError("resource-limit", "This insertion would push outline groups outside the worksheet.");
  }
  const edges = new Map<number, number>();
  const folds = new Set<string>();
  for (const group of workbookOutlineGroups(outline)) {
    const spans = mapWorkbookAxisSpan(group, splice);
    if (!spans.length) continue;
    // Inserting within a group includes the new positions at the group's depth.
    const first = spans[0]!.first, last = spans.at(-1)!.last;
    edges.set(first, (edges.get(first) ?? 0) + 1);
    edges.set(last + 1, (edges.get(last + 1) ?? 0) - 1);
    if (group.collapsed) folds.add(workbookOutlineKey({ first, last, level: group.level }));
  }
  const levels: WorkbookOutlineLevel[] = [];
  let start = 0, level = 0;
  for (const [edge, delta] of [...edges].sort(([a], [b]) => a - b)) {
    appendWorkbookOutlineLevel(levels, { first: start, last: edge - 1, level });
    level += delta;
    start = edge;
  }
  return { summaryBefore: outline.summaryBefore, levels, collapsed: workbookOutlineTopology(levels).filter(group => folds.has(workbookOutlineKey(group))) };
}
