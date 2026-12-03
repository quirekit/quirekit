import { formatWorkbookColumn, workbookDimensionAt, type WorkbookDimensionPatch, type WorkbookDimensionSpan,
  type WorkbookWorksheetDimensionChange } from "@quirekit/workbook";

import { describeWorkbookOutlineChanges, presentWorkbookOutlineChanges } from "./outline";

/** @param span - One authored dimension interval, if present. @returns Its explicit fields for a JSON preview. */
function fields(span: WorkbookDimensionSpan | undefined): WorkbookDimensionPatch {
  return { ...(span?.size !== undefined && { size: span.size }), ...(span?.hidden !== undefined && { hidden: span.hidden }) };
}

/** @param changes - Exact dimension patch from the workbook. @returns Bounded visible differences and the total number of affected intervals. */
export function presentWorkbookDimensions(changes: readonly WorkbookWorksheetDimensionChange[] = []) {
  const areas = [];
  let count = 0;
  for (const { sheetId, before, after } of changes) for (const axis of ["row", "column"] as const) {
    const key = axis === "row" ? "rows" : "columns";
    if (before[key] === after[key]) continue;
    const edges = new Set<number>();
    for (const span of [...before[key], ...after[key]]) { edges.add(span.first); edges.add(span.last + 1); }
    const points = [...edges].sort((a, b) => a - b);
    for (let i = 0; i + 1 < points.length; i++) {
      const first = points[i]!, last = points[i + 1]! - 1;
      const from = workbookDimensionAt(before[key], first), to = workbookDimensionAt(after[key], first);
      if (from?.size === to?.size && from?.hidden === to?.hidden) continue;
      count++;
      if (areas.length >= 20) continue;
      const start = axis === "row" ? String(first + 1) : formatWorkbookColumn(first);
      const end = axis === "row" ? String(last + 1) : formatWorkbookColumn(last);
      areas.push({ sheetId, axis, range: first === last ? start : start + ":" + end, before: fields(from), after: fields(to) });
    }
  }
  const outline = presentWorkbookOutlineChanges(changes);
  return { count, areas, ...(outline.count && { outline }) };
}

/** @param presentation - Bounded summary for a user. @param names - Current worksheet names.
 * @returns Human-readable axis and dimension details for approval. */
export function describeWorkbookDimensions(presentation: ReturnType<typeof presentWorkbookDimensions>, names: ReadonlyMap<string, string>): string[] {
  const details = presentation.areas.map(({ sheetId, range, axis, before, after }) => {
    const properties = [];
    if (before.size !== after.size) {
      const unit = axis === "row" ? "pt" : "characters";
      properties.push(after.size === undefined ? "restore the source size" : `set size to ${after.size} ${unit}`);
    }
    if (before.hidden !== after.hidden) {
      properties.push(after.hidden === undefined ? "restore the source visibility" : after.hidden ? "hide" : "show manually hidden positions");
    }
    return `On "${names.get(sheetId) ?? sheetId}", ${axis} ${range} will ${properties.join(" and ")}.`;
  });
  if (presentation.count > details.length) details.push(`${presentation.count} total row or column dimension changes.`);
  return presentation.outline ? [...details, ...describeWorkbookOutlineChanges(presentation.outline, names)] : details;
}
