import { WorkbookError } from "../../../model/error";
import { allocateWorkbookPivotFieldName, expandWorkbookPivotFields } from "../axis";
import { maximumWorkbookPivotCells, workbookPivotKey } from "../cache";
import type { WorkbookPivotCache, WorkbookPivotFieldItemOrder, WorkbookPivotLayout, WorkbookPivotValue } from "../types";
import type { WorkbookPivotMemberLevel, WorkbookPivotResolvedMemberField } from "./types";

/** @param cache - Last refreshed source data. @param layout - Layout after calendar field expansion.
 * @param fields - Field captions after calendar expansion. @param captions - Reserved measure captions.
 * @param baseMember - Calendar and raw source projection. @param reserved - Budget already used by date grouping.
 * @returns Generated field memberships and an expanded layout that still uses raw measures and filters. */
export function projectWorkbookPivotMembers(cache: WorkbookPivotCache, layout: WorkbookPivotLayout, fields: readonly string[],
  captions: readonly string[], baseMember: (record: readonly WorkbookPivotValue[], field: number) => WorkbookPivotValue, reserved: number) {
  const memberFields: WorkbookPivotResolvedMemberField[] = [];
  if (!layout.memberGroups?.length) return { fields, layout, memberFields, member: baseMember };
  const names = [...fields];
  const used = new Set([...fields, ...captions].map(name => name.toUpperCase()));
  const levels = new Map<number, readonly number[]>();
  const labels = new Map<number, ReadonlyMap<string, WorkbookPivotValue>>();
  const order: WorkbookPivotFieldItemOrder[] = [];
  let remaining = maximumWorkbookPivotCells - reserved;
  for (const group of layout.memberGroups) {
    const { field: sourceField } = group;
    const definitions = [group, ...group.parents ?? []];
    const raw = new Map<string, WorkbookPivotValue>();
    for (const record of cache.records) {
      const value = record[sourceField]!, key = workbookPivotKey(value);
      if (!raw.has(key)) raw.set(key, value);
    }
    // Each level maps the same source item table, including members absent at this refresh.
    for (const level of definitions) for (const { members } of level.groups) for (const value of members) {
      const key = workbookPivotKey(value);
      if (!raw.has(key)) raw.set(key, value);
    }
    remaining -= raw.size * definitions.length;
    if (remaining < 0) throw new WorkbookError("resource-limit", "自定义分组成员超过数据透视表的上限。");
    const sourceItems = [...raw.values()];
    const chain: number[] = [];
    let child: ReadonlyMap<string, WorkbookPivotValue> | undefined;
    for (const [index, level] of definitions.entries()) {
      const field = names.length;
      const memberLevel = index + 1;
      const defaultName = cache.fields[sourceField] + " 分组" + (index ? " " + memberLevel : "");
      const name = allocateWorkbookPivotFieldName(level.caption ?? defaultName, used);
      if (level.caption && name !== level.caption) throw new WorkbookError("invalid-input", "分组字段名称需要与其他字段区分。");
      names.push(name);
      const { items, mapping, projected } = projectLevel(level, raw, child);
      labels.set(field, projected);
      order.push({ field, items: level.order ?? items });
      memberFields.push({ field, sourceField, memberLevel, name, items, mapping, sourceItems,
        ...(memberLevel < definitions.length && { parent: field + 1 }) });
      chain.unshift(field);
      child = projected;
    }
    if (group.showMembers !== false) chain.push(sourceField);
    levels.set(sourceField, chain);
  }
  const expanded = expandWorkbookPivotFields(layout, levels);
  const fieldItemOrder = [...(expanded.fieldItemOrder ?? []), ...order];
  return { fields: names, layout: { ...expanded, fieldItemOrder }, memberFields,
    /** @param record - Raw record. @param field - Expanded axis field. @returns Its group or original value. */
    member(record: readonly WorkbookPivotValue[], field: number): WorkbookPivotValue {
      const mapping = labels.get(field);
      if (!mapping) return baseMember(record, field);
      const sourceField = memberFields[field - fields.length]!.sourceField;
      return mapping.get(workbookPivotKey(record[sourceField]!))!;
    }
  };
}

/** @param level - Definitions for this level. @param raw - Shared raw values by identity.
 * @param child - Immediately lower assignments, if present. @returns Native item ordinals and resolved labels. */
function projectLevel(level: WorkbookPivotMemberLevel, raw: ReadonlyMap<string, WorkbookPivotValue>,
  child: ReadonlyMap<string, WorkbookPivotValue> | undefined) {
  const assigned = new Map(level.groups.flatMap(({ name, members }) => members.map(value => [workbookPivotKey(value), name] as const)));
  const groupNames = new Set(level.groups.map(({ name }) => workbookPivotKey(name)));
  const items: WorkbookPivotValue[] = [];
  const indexes = new Map<string, number>();
  const projected = new Map<string, WorkbookPivotValue>();
  const parentOfChild = new Map<string, number>();
  const mapping = [...raw].map(([key, value]) => {
    const lower = child ? child.get(key)! : value;
    const lowerKey = workbookPivotKey(lower);
    const groupName = assigned.get(key);
    if (groupName === undefined && groupNames.has(lowerKey)) {
      throw new WorkbookError("invalid-input", "自定义组名称与未归组的成员重复，请修改组名。");
    }
    const label = groupName ?? lower, labelKey = workbookPivotKey(label);
    let index = indexes.get(labelKey);
    if (index === undefined) {
      index = items.length;
      indexes.set(labelKey, index);
      items.push(label);
    }
    // A whole child item must map to one parent so both labels describe the same subtree.
    const parent = parentOfChild.get(lowerKey);
    if (parent !== undefined && parent !== index) {
      throw new WorkbookError("invalid-input", "同一个下层分组需要整体归入同一个上层组。请调整上层成员。");
    }
    parentOfChild.set(lowerKey, index);
    projected.set(key, label);
    return index;
  });
  return { items, mapping, projected };
}
