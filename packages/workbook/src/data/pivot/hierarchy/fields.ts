import { WorkbookError } from "../../../model/error";
import { copyWorkbookPivotValue, maximumWorkbookPivotCells, workbookPivotKey } from "../cache";
import type { WorkbookPivotResolvedDateField } from "../calendar/types";
import type { WorkbookPivotResolvedMemberField } from "../members/types";
import type { WorkbookPivotLayout } from "../types";
import type { WorkbookPivotAxisFieldRef, WorkbookPivotCollapsedItems } from "./types";

/** @param ref - A dimension in source coordinates. @returns Key shared by the editor and native mapping. */
export function workbookPivotAxisFieldKey({ field, level, memberLevel }: WorkbookPivotAxisFieldRef): string {
  const suffix = memberLevel !== undefined && (level !== "members" || memberLevel !== 1) ? ":" + memberLevel : "";
  return field + ":" + (level ?? "") + suffix;
}

/** @param ref - One dimension and optional settings. @returns Only its canonical identity. */
export function copyWorkbookPivotAxisFieldRef({ field, level, memberLevel }: WorkbookPivotAxisFieldRef): WorkbookPivotAxisFieldRef {
  return { field, ...(level && { level }), ...(memberLevel !== undefined && memberLevel !== 1 && { memberLevel }) };
}

/** @param field - Native field index. @param date - Calendar definition. @param member - Custom group definition.
 * @returns The corresponding stable source reference. */
export function workbookPivotAxisFieldRef(field: number, date?: WorkbookPivotResolvedDateField,
  member?: WorkbookPivotResolvedMemberField): WorkbookPivotAxisFieldRef {
  if (date) return { field: date.sourceField, level: date.unit };
  if (member) return copyWorkbookPivotAxisFieldRef({ field: member.sourceField, level: "members", memberLevel: member.memberLevel });
  return { field };
}

/** @param layout - Canonical grouping definitions. @param axis - One ordered list of source fields.
 * @returns The stable reference of each effective grouping level. */
export function workbookPivotAxisFields(layout: WorkbookPivotLayout, axis: readonly number[]): WorkbookPivotAxisFieldRef[] {
  const dates = new Map(layout.dateGroups?.map(group => [group.field, group.units]));
  const members = new Map(layout.memberGroups?.map(group => [group.field, group]));
  return axis.flatMap((field): WorkbookPivotAxisFieldRef[] => {
    const units = dates.get(field);
    const group = members.get(field);
    if (units) return units.map(level => ({ field, level }));
    if (group) {
      const count = (group.parents?.length ?? 0) + 1;
      const levels = Array.from({ length: count }, (_, index) =>
        copyWorkbookPivotAxisFieldRef({ field, level: "members", memberLevel: count - index }));
      if (group.showMembers !== false) levels.push({ field });
      return levels;
    }
    return [{ field }];
  });
}

/** @param layout - Canonical dimension placements and grouping settings.
 * @param branchesOnly - Include only fields with another dimension below them.
 * @returns All valid stable references in display order. */
function axisKeys(layout: WorkbookPivotLayout, branchesOnly = false): ReadonlySet<string> {
  return new Set([layout.rowFields, layout.columnFields].flatMap(axis => {
    const fields = workbookPivotAxisFields(layout, axis);
    return (branchesOnly ? fields.slice(0, -1) : fields).map(workbookPivotAxisFieldKey);
  }));
}

/** @param layout - Current canonical layout. @param ref - Target field.
 * @returns Whether the field has a subordinate dimension to expand. */
export function isWorkbookPivotBranch(layout: WorkbookPivotLayout, ref: WorkbookPivotAxisFieldRef): boolean {
  return axisKeys(layout, true).has(workbookPivotAxisFieldKey(ref));
}

/** @param layout - A revised field layout. @param items - Existing report preferences.
 * @returns Settings of dimensions still on either grouping axis. */
export function retainWorkbookPivotCollapsedItems(layout: WorkbookPivotLayout, items: readonly WorkbookPivotCollapsedItems[] = []) {
  const fields = axisKeys(layout);
  return items.filter(item => fields.has(workbookPivotAxisFieldKey(item)));
}

/** @param layout - Canonical report after validating its grouping definitions.
 * @returns A detached sparse field-item map in stable order. */
export function copyWorkbookPivotCollapsedItems(layout: WorkbookPivotLayout): readonly WorkbookPivotCollapsedItems[] {
  const entries = layout.collapsedItems ?? [];
  const available = axisKeys(layout);
  const used = new Set<string>();
  let count = 0;
  const result = entries.map(entry => {
    const key = workbookPivotAxisFieldKey(entry);
    count += entry.items.length;
    if (!available.has(key) || used.has(key) || count > maximumWorkbookPivotCells) {
      throw new WorkbookError("invalid-input", "折叠项需要对应数据透视表的行列字段和成员。");
    }
    used.add(key);
    const items = new Map(entry.items.map(value => [workbookPivotKey(value), copyWorkbookPivotValue(value)]));
    return Object.freeze({ ...copyWorkbookPivotAxisFieldRef(entry),
      items: Object.freeze([...items.keys()].sort().map(key => items.get(key)!)) });
  });
  return Object.freeze(result.filter(({ items }) => items.length).sort((a, b) =>
    a.field - b.field || (a.level ?? "").localeCompare(b.level ?? "") || (a.memberLevel ?? 1) - (b.memberLevel ?? 1)));
}
