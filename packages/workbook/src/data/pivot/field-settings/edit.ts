import { WorkbookError } from "../../../model/error";
import { workbookPivotKey } from "../cache";
import { copyWorkbookPivotAxisFieldRef, workbookPivotAxisFieldKey } from "../hierarchy/fields";
import type { WorkbookPivotAxisFieldRef } from "../hierarchy/types";
import { projectWorkbookPivotFields, workbookPivotAxisMembers } from "../projection";
import type { WorkbookPivotCache, WorkbookPivotLayout, WorkbookPivotTable } from "../types";
import { isWorkbookPivotMeasureFilter } from "./measure/settings";
import { isWorkbookPivotSourceMemberField } from "./model";
import type { WorkbookPivotFieldChange, WorkbookPivotFieldSettings } from "./types";

/** @param table - Immutable published report. @param ref - Grouped dimension or standalone source field.
 * @returns The validated field caption, current preferences and distinct cache members, including hidden ones. */
export function readWorkbookPivotFieldOptions(table: WorkbookPivotTable, ref: WorkbookPivotAxisFieldRef) {
  const key = workbookPivotAxisFieldKey(ref);
  const { nativeFields, fields, member, captions } = projectWorkbookPivotFields(table.cache, table);
  const field = nativeFields.get(key);
  if (field === undefined) throw new WorkbookError("invalid-input", "请选择数据透视表中的行列字段或可筛选的源字段。");
  const settings = table.fieldSettings?.find(entry => workbookPivotAxisFieldKey(entry) === key);
  return { caption: fields[field]!, captions, settings, items: workbookPivotAxisMembers(table.cache, field, member) };
}

/** @param table - Published report. @returns Cached source columns eligible for standalone member selection. */
export function listWorkbookPivotSourceMemberFields(table: WorkbookPivotTable) {
  return table.cache.fields.flatMap((caption, field) => isWorkbookPivotSourceMemberField(table, table.cache.fields.length, { field })
    ? [{ field, caption }] : []);
}

/** @param table - Report before the edit. @param change - Filter and sort changes for one dimension.
 * @returns Sparse settings with other fields and omitted properties preserved. */
export function changeWorkbookPivotFieldSettings(table: WorkbookPivotTable, change: WorkbookPivotFieldChange): readonly WorkbookPivotFieldSettings[] {
  if (isWorkbookPivotSourceMemberField(table, table.cache.fields.length, change)
    && (change.sort != null || change.filter != null && change.filter.kind !== "members")) {
    throw new WorkbookError("invalid-input", "未放入报表的源字段只支持按成员筛选。");
  }
  const key = workbookPivotAxisFieldKey(change);
  const fields = [...table.fieldSettings ?? []];
  const position = fields.findIndex(entry => workbookPivotAxisFieldKey(entry) === key);
  const current = fields[position];
  const filter = change.filter === undefined ? current?.filter : change.filter ?? undefined;
  const sort = change.sort === undefined ? current?.sort : change.sort ?? undefined;
  if (!sort && !filter) {
    if (position >= 0) fields.splice(position, 1);
    return fields;
  }
  if (change.filter?.kind === "members") {
    const { items } = readWorkbookPivotFieldOptions(table, change);
    if (change.filter.items.some(item => !items.has(workbookPivotKey(item)))) {
      throw new WorkbookError("invalid-input", "数据透视表的筛选项已不在缓存中。");
    }
  }
  const next = { ...copyWorkbookPivotAxisFieldRef(change), filter, sort };
  // Explicitly reapplying a measured rule makes it the last one evaluated.
  // A sort-only edit keeps that field's current filter position.
  if (position >= 0 && !isWorkbookPivotMeasureFilter(change.filter)) fields[position] = next;
  else {
    if (position >= 0) fields.splice(position, 1);
    fields.push(next);
  }
  return fields;
}

/** @param cache - Newly refreshed source rows. @param layout - Retained dimensions and filters.
 * @returns Filters whose member references agree with the refreshed native cache. */
export function refreshWorkbookPivotFieldSettings(cache: WorkbookPivotCache, layout: WorkbookPivotLayout): readonly WorkbookPivotFieldSettings[] | undefined {
  const settings = layout.fieldSettings;
  if (!settings?.some(({ filter }) => filter?.kind === "members")) return settings;
  const { nativeFields, member } = projectWorkbookPivotFields(cache, layout);
  return settings.flatMap(entry => {
    const { filter, sort } = entry;
    if (filter?.kind !== "members") return [entry];
    const current = workbookPivotAxisMembers(cache, nativeFields.get(workbookPivotAxisFieldKey(entry))!, member);
    const items = filter.items.filter(item => current.has(workbookPivotKey(item)));
    if (!items.length && filter.mode === "exclude") return sort ? [{ ...copyWorkbookPivotAxisFieldRef(entry), sort }] : [];
    return [{ ...entry, filter: { ...filter, items } }];
  });
}
