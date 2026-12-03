import { formatWorkbookColumn, sameWorkbookAxisOutline, workbookOutlineGroups, workbookOutlineKey,
  type WorkbookDimensionAxis, type WorkbookOutlineLevel, type WorkbookRange, type WorkbookWorksheetDimensionChange,
  type WorkbookWorksheetOutline } from "@quirekit/workbook";

/** @param axis - Group dimension. @param group - Group and depth within the sheet.
 * @returns A command-compatible A1 target and user-visible axis interval. */
function groupLocation(axis: WorkbookDimensionAxis, { first, last }: WorkbookOutlineLevel) {
  const row = axis === "row";
  const start = row ? String(first + 1) : formatWorkbookColumn(first);
  const end = row ? String(last + 1) : formatWorkbookColumn(last);
  const leading = row ? "A" + start : start + "1";
  const trailing = row ? "A" + end : end + "1";
  return { range: first === last ? leading : leading + ":" + trailing, positions: first === last ? start : start + ":" + end };
}

/** @param outline - Worksheet outline. @param range - Requested rectangle. @param axis - Optional axis restriction.
 * @returns Exact fold command targets, including enclosing groups intersecting the request. */
export function queryWorkbookOutline(outline: WorkbookWorksheetOutline | undefined, range: WorkbookRange, axis?: WorkbookDimensionAxis) {
  return (["row", "column"] as const).flatMap(dimension => {
    if (axis && axis !== dimension) return [];
    const groups = workbookOutlineGroups(outline?.[dimension]);
    const start = dimension === "row" ? range.startRow : range.startColumn;
    const end = dimension === "row" ? range.endRow : range.endColumn;
    return groups.filter(group => group.last >= start && group.first <= end).map(group => ({
      axis: dimension, ...groupLocation(dimension, group), level: group.level, collapsed: group.collapsed,
      summary: outline?.[dimension]?.summaryBefore ? "before" : "after"
    }));
  });
}

/** @param changes - Actual worksheet dimension data. @returns A bounded list and count of changes in outline groups. */
export function presentWorkbookOutlineChanges(changes: readonly WorkbookWorksheetDimensionChange[]) {
  const groups = [];
  let count = 0;
  for (const { sheetId, before, after } of changes) for (const axis of ["row", "column"] as const) {
    const from = before.outline?.[axis], to = after.outline?.[axis];
    if (sameWorkbookAxisOutline(from, to)) continue;
    const prior = new Map(workbookOutlineGroups(from).map(group => [workbookOutlineKey(group), group]));
    const current = new Map(workbookOutlineGroups(to).map(group => [workbookOutlineKey(group), group]));
    for (const key of new Set([...prior.keys(), ...current.keys()])) {
      const previous = prior.get(key), next = current.get(key);
      if (previous?.collapsed === next?.collapsed) continue;
      count++;
      if (groups.length < 20) {
        const group = next ?? previous!;
        groups.push({ sheetId, axis, ...groupLocation(axis, group), level: group.level,
          before: previous?.collapsed ?? null, after: next?.collapsed ?? null });
      }
    }
  }
  return { count, groups };
}

/** @param change - Bounded outline edits. @param names - Current worksheet display names.
 * @returns User-readable group operations for the approval preview. */
export function describeWorkbookOutlineChanges(change: ReturnType<typeof presentWorkbookOutlineChanges>, names: ReadonlyMap<string, string>): string[] {
  const descriptions = change.groups.map(({ sheetId, axis, positions, level, before, after }) => {
    const kind = after === null ? "remove the group" : before === null ? `create an ${after ? "initially collapsed" : "expanded"} group`
      : after ? "collapse the group" : "expand the group";
    return `On "${names.get(sheetId) ?? sheetId}", ${kind} for ${axis} ${positions} at detail level ${level}.`;
  });
  if (change.count > descriptions.length) descriptions.push(`${change.count} total outline group changes.`);
  return descriptions;
}
