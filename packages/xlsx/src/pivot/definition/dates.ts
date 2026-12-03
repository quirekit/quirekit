import { formatWorkbookClockTime, formatWorkbookDate, workbookPivotDateUnits, type WorkbookPivotDateGroup, type WorkbookPivotLayout,
  type WorkbookPivotSubtotal } from "@quirekit/workbook";
import type { XlsxPivotCache, XlsxPivotDateField } from "../types";

/** @param native - Original table definitions in native field order. @param input - Raw cache and generated field identities.
 * @param memberOrder - Native pivot field items, indexed into group or shared members.
 * @returns Row and column placements expressed against the original worksheet columns. */
export function collapseXlsxPivotDateAxes(native: WorkbookPivotLayout, input: XlsxPivotCache,
  memberOrder: readonly (readonly number[])[]): WorkbookPivotLayout {
  if (!input.dateFields.size) return native;
  const dateSystem = input.cache.dateSystem ?? "1900";
  const bySource = new Map<number, XlsxPivotDateField[]>();
  for (const level of input.dateFields.values()) {
    const levels = bySource.get(level.sourceField) ?? [];
    levels.push(level);
    bySource.set(level.sourceField, levels);
  }
  for (const [source, levels] of bySource) {
    levels.sort((left, right) => workbookPivotDateUnits.indexOf(left.unit) - workbookPivotDateUnits.indexOf(right.unit));
    const first = levels[0]!;
    if (new Set(levels.map(level => level.unit)).size !== levels.length || levels.at(-1)?.field !== source
      || levels.length > 1 && levels.some(level => level.daysPerGroup)
      || levels.some(({ start, end, autoStart, autoEnd, parent }, offset) => start !== first.start || end !== first.end
        || autoStart !== first.autoStart || autoEnd !== first.autoEnd || parent !== undefined && parent !== levels[offset - 1]?.field)) {
      throw new Error("数据透视表的日期分组未形成可编辑的同源层级。");
    }
  }

  const dateGroups: WorkbookPivotDateGroup[] = [];
  const subtotals: WorkbookPivotSubtotal[] = [];
  const used = new Set<number>();
  const nativeSubtotals = new Map(native.subtotals?.map(({ field, aggregate }) => [field, aggregate]));
  /** @param axis - Displayed native row or column fields. @param marker - Native boundary of the measure field.
   * @returns Original source fields and the boundary in source field space. */
  function collapse(axis: readonly number[], marker: number | undefined) {
    const fields: number[] = [];
    let position: number | undefined;
    // Levels must be adjacent and ordered from coarse to fine, so editing one
    // worksheet field does not relocate an unrelated axis member.
    for (let index = 0; index < axis.length;) {
      if (index === marker) position = fields.length;
      const field = axis[index]!;
      const date = input.dateFields.get(field);
      if (!date) {
        fields.push(field);
        const aggregate = nativeSubtotals.get(field);
        if (aggregate) subtotals.push({ field, aggregate });
        index++;
        continue;
      }
      const group = bySource.get(date.sourceField)!;
      if (used.has(date.sourceField) || !group.every((level, offset) => axis[index + offset] === level.field)) {
        throw new Error("数据透视表的日期层级跨轴或与其他字段交错。");
      }
      used.add(date.sourceField);
      fields.push(date.sourceField);
      const active = group.filter((_, offset) => index + offset < axis.length - 1);
      const aggregate = nativeSubtotals.get((active[0] ?? date).field);
      if (active.some(level => nativeSubtotals.get(level.field) !== aggregate)) {
        throw new Error("数据透视表的日期层级使用了不同的小计方式。");
      }
      if (aggregate) subtotals.push({ field: date.sourceField, aggregate });
      const bounds = group.at(-1)!;
      const start = bounds.clock ? formatWorkbookClockTime(bounds.start) : formatWorkbookDate(Math.floor(bounds.start), dateSystem);
      const end = bounds.clock ? formatWorkbookClockTime(bounds.end) : formatWorkbookDate(Math.floor(bounds.end), dateSystem);
      dateGroups.push({ field: date.sourceField, units: group.map(({ unit }) => unit),
        ...(bounds.autoStart ? {} : { start: bounds.startTimestamp ?? start }),
        ...(bounds.autoEnd ? {} : { end: bounds.endTimestamp ?? end }),
        ...(bounds.daysPerGroup && { daysPerGroup: bounds.daysPerGroup }),
        labels: { start, end, fields: group.map(({ field, unit, name, items }) => {
          const order = memberOrder[field]!;
          return { unit, name, items, ...(order.some((member, index) => member !== index) && { order }) };
        }) } });
      index += group.length;
    }
    if (marker === axis.length) position = fields.length;
    if (marker !== undefined && position === undefined) throw new Error("数据透视表的数值轴拆开了日期层级。");
    return { fields, position };
  }

  const marker = native.valuesAxis;
  const rows = collapse(native.rowFields, marker?.axis === "row" ? marker.position : undefined);
  const columns = collapse(native.columnFields, marker?.axis === "column" ? marker.position : undefined);
  if (used.size !== bySource.size) throw new Error("数据透视表包含未放在行列轴中的日期分组。");
  return { ...native, rowFields: rows.fields, columnFields: columns.fields, dateGroups, subtotals,
    ...(marker && { valuesAxis: { axis: marker.axis, position: (marker.axis === "row" ? rows : columns).position! } }) };
}
