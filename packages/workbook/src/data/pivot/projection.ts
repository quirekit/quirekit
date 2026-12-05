import { workbookPivotKey } from "./cache";
import { workbookPivotFieldNames } from "./calculated/names";
import { projectWorkbookPivotDates } from "./calendar/project";
import { isWorkbookPivotSourceMemberField } from "./field-settings/model";
import { workbookPivotAxisFieldKey, workbookPivotAxisFieldRef } from "./hierarchy/fields";
import type { WorkbookPivotCollapsedItems } from "./hierarchy/types";
import { projectWorkbookPivotMembers } from "./members/project";
import { workbookPivotCaptions } from "./model";
import { projectWorkbookPivotNumbers } from "./number/project";
import type { WorkbookPivotCache, WorkbookPivotLayout, WorkbookPivotValue } from "./types";

/** @param cache - Raw data at the last refresh. @param canonical - Validated source layout.
 * @returns Derived fields, their native positions and the typed item resolver. */
export function projectWorkbookPivotFields(cache: WorkbookPivotCache, canonical: WorkbookPivotLayout) {
  const captions = workbookPivotCaptions({ fields: workbookPivotFieldNames(cache.fields, canonical.calculatedFields) }, canonical.values);
  const calendar = projectWorkbookPivotDates(cache, canonical, captions);
  const { dateFields } = calendar;
  const calendarItems = dateFields.reduce((sum, level) => sum + level.items.length, 0);
  const grouped = projectWorkbookPivotMembers(cache, calendar.layout, calendar.fields, captions, calendar.member, calendarItems);
  const { fields, memberFields } = grouped;
  const { layout, numberFields, member } = projectWorkbookPivotNumbers(cache, grouped.layout, grouped.member,
    calendarItems + memberFields.reduce((sum, level) => sum + level.sourceItems.length, 0));
  const dates = new Map(dateFields.map(entry => [entry.field, entry]));
  const groups = new Map(memberFields.map(entry => [entry.field, entry]));
  const refs = new Map([...layout.rowFields, ...layout.columnFields].map(field =>
    [field, workbookPivotAxisFieldRef(field, dates.get(field), groups.get(field))]));
  const nativeFields = new Map([...refs].map(([field, ref]) => [workbookPivotAxisFieldKey(ref), field]));
  // Fields outside the report retain source cache ordinals, even when grouping adds native axis fields.
  for (let field = 0; field < cache.fields.length; field++) {
    const ref = { field };
    if (isWorkbookPivotSourceMemberField(canonical, cache.fields.length, ref)) nativeFields.set(workbookPivotAxisFieldKey(ref), field);
  }
  const fieldSettings = canonical.fieldSettings?.map(entry =>
    ({ field: nativeFields.get(workbookPivotAxisFieldKey(entry))!, filter: entry.filter, sort: entry.sort }));
  const blankRows = canonical.reportPresentation?.blankRows;
  const blankRowFields = blankRows === true ? layout.rowFields.slice(0, -1)
    : blankRows ? blankRows.map(ref => nativeFields.get(workbookPivotAxisFieldKey(ref))!) : [];
  const collapsedItems: WorkbookPivotCollapsedItems[] = [];
  const retained = canonical.collapsedItems?.flatMap(entry => {
    const field = nativeFields.get(workbookPivotAxisFieldKey(entry));
    if (field === undefined) return [];
    const available = workbookPivotAxisMembers(cache, field, member);
    const items = entry.items.filter(item => available.has(workbookPivotKey(item)));
    if (!items.length) return [];
    collapsedItems.push({ field, items });
    return [{ ...entry, items }];
  });
  return { fields, captions, layout: { ...layout, collapsedItems, fieldSettings }, dateFields, numberFields, memberFields, member, blankRowFields,
    refs, nativeFields, retained };
}

/** @param cache - Raw worksheet records. @param field - Projected field index. @param member - Group member resolver.
 * @returns Unique typed members from the full refreshed source, even when the report filters them out. */
export function workbookPivotAxisMembers(cache: WorkbookPivotCache, field: number,
  member: (record: readonly WorkbookPivotValue[], field: number) => WorkbookPivotValue): ReadonlyMap<string, WorkbookPivotValue> {
  const items = new Map<string, WorkbookPivotValue>();
  for (const record of cache.records) {
    const value = member(record, field);
    const key = workbookPivotKey(value);
    if (!items.has(key)) items.set(key, value);
  }
  return items;
}
