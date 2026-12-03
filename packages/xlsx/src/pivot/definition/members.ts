import { workbookPivotKey, type WorkbookPivotLayout, type WorkbookPivotMemberGroup, type WorkbookPivotMemberGrouping,
  type WorkbookPivotResolvedMemberField, type WorkbookPivotSubtotal, type WorkbookPivotValue } from "@quirekit/workbook";
import type { XlsxPivotCache } from "../types";

/** @param layout - Native axis after date levels have been mapped. @param input - Shared native cache.
 * @param members - Pivot field item order. @param displayed - Cache items with report-specific group aliases.
 * @returns A canonical source layout with named group settings. */
export function collapseXlsxPivotMemberAxes(layout: WorkbookPivotLayout, input: XlsxPivotCache,
  members: readonly (readonly number[])[], displayed: readonly (readonly WorkbookPivotValue[])[]): WorkbookPivotLayout {
  if (!input.memberFields.size) return layout;
  const groups: WorkbookPivotMemberGrouping[] = [];
  const subtotals: WorkbookPivotSubtotal[] = [];
  const placed = new Set([...layout.rowFields, ...layout.columnFields]);
  const seen = new Set<number>();
  const aggregates = new Map(layout.subtotals?.map(({ field, aggregate }) => [field, aggregate]));
  const chains = new Map<number, WorkbookPivotResolvedMemberField[]>();
  for (const level of input.memberFields.values()) {
    const chain = chains.get(level.sourceField) ?? [];
    chain[level.memberLevel - 1] = level;
    chains.set(level.sourceField, chain);
  }
  if ([...layout.values, ...layout.filters].some(({ field }) => input.memberFields.has(field))) {
    throw new Error("自定义分组用作筛选或值字段时无法直接重建。");
  }

  /** @param axis - One native axis. @param marker - Values slot index. @returns Source fields and the adjusted Values slot. */
  function collapse(axis: readonly number[], marker: number | undefined) {
    const fields: number[] = [];
    let position: number | undefined;
    for (let index = 0; index < axis.length;) {
      if (index === marker) position = fields.length;
      const field = axis[index]!, group = input.memberFields.get(field);
      const aggregate = aggregates.get(field);
      if (!group) {
        fields.push(field);
        if (aggregate) subtotals.push({ field, aggregate });
        index++;
        continue;
      }
      const { sourceField, memberLevel } = group;
      const chain = chains.get(sourceField)!.slice(0, memberLevel);
      const next = index + chain.length;
      const withOriginal = axis[next] === sourceField;
      const end = next + Number(withOriginal);
      const sequence = [...chain].reverse().map(({ field }) => field);
      if (withOriginal) sequence.push(sourceField);
      if (seen.has(sourceField) || !withOriginal && placed.has(sourceField)
        || sequence.some((field, offset) => axis[index + offset] !== field
          || offset > 0 && index + offset < axis.length - 1 && aggregates.get(field) !== aggregate)) {
        throw new Error("手工分组字段与原字段的轴、层级或小计方式不一致。");
      }
      seen.add(sourceField);
      const [innermost, ...parents] = chain.map((level, position) => {
        const labels = displayed[level.field]!;
        const child = chain[position - 1];
        const definitions = readMemberGroups(level, labels, child, child && displayed[child.field]!);
        const order = members[level.field]!.map(ordinal => labels[ordinal]!);
        return { caption: level.name, groups: definitions, ...(order.length && { order }) };
      });
      groups.push({ field: sourceField, ...innermost!, ...(withOriginal ? {} : { showMembers: false }),
        ...(parents.length && { parents }) });
      fields.push(sourceField);
      if (aggregate) subtotals.push({ field: sourceField, aggregate });
      index = end;
    }
    if (marker === axis.length) position = fields.length;
    if (marker !== undefined && position === undefined) throw new Error("数据透视表的数值轴拆开了手工分组。");
    return { fields, position };
  }

  const marker = layout.valuesAxis;
  const rows = collapse(layout.rowFields, marker?.axis === "row" ? marker.position : undefined);
  const columns = collapse(layout.columnFields, marker?.axis === "column" ? marker.position : undefined);
  return { ...layout, rowFields: rows.fields, columnFields: columns.fields, memberGroups: groups, subtotals,
    ...(marker && { valuesAxis: { axis: marker.axis, position: (marker.axis === "row" ? rows : columns).position! } }) };
}

/** @param group - Original cached group members and assignment. @param labels - Effective report captions.
 * @param child - The member level beneath this one, if any. @param childLabels - Lower report captions.
 * @returns Named groups, with unchanged child members left to inherit their existing caption. */
function readMemberGroups(group: WorkbookPivotResolvedMemberField, labels: readonly WorkbookPivotValue[],
  child: WorkbookPivotResolvedMemberField | undefined, childLabels: readonly WorkbookPivotValue[] | undefined): readonly WorkbookPivotMemberGroup[] {
  const assignment = labels.map(() => ({ members: new Map<string, WorkbookPivotValue>(), inherited: true }));
  group.sourceItems.forEach((value, index) => {
    const ordinal = group.mapping[index]!;
    const entry = assignment[ordinal]!;
    const lower = child ? childLabels![child.mapping[index]!]! : value;
    const key = workbookPivotKey(lower);
    entry.inherited &&= key === workbookPivotKey(labels[ordinal]!);
    entry.members.set(workbookPivotKey(value), value);
  });
  return labels.flatMap((name, index) => {
    const { inherited, members } = assignment[index]!;
    if (inherited) return [];
    if (typeof name !== "string" || !name) throw new Error("自定义分组缺少有效的名称。");
    return [{ name, members: [...members.values()] }];
  });
}
