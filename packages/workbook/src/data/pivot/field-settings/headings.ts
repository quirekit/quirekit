import { workbookPivotDateUnitLabels } from "../calendar/model";
import { workbookPivotAxisFieldKey, workbookPivotAxisFields } from "../hierarchy/fields";
import { workbookPivotReportOffsets } from "../plan";
import type { WorkbookPivotTable } from "../types";
import { workbookPivotValuesAxis } from "../values-axis";
import type { WorkbookPivotFieldHeading, WorkbookPivotHeadingField } from "./types";

const byTable = new WeakMap<WorkbookPivotTable, readonly WorkbookPivotFieldHeading[]>();

/** @param table - Immutable published report. @returns Header placements without scanning cached records. */
export function readWorkbookPivotFieldHeadings(table: WorkbookPivotTable): readonly WorkbookPivotFieldHeading[] {
  let headings = byTable.get(table);
  if (headings) return headings;
  const rows = workbookPivotAxisFields(table, table.rowFields);
  const columns = workbookPivotAxisFields(table, table.columnFields);
  const { startRow, startColumn, endColumn } = table.output;
  const { headerRows, filterRows, labelColumns } = workbookPivotReportOffsets(table, rows.length, columns.length);
  const filters = new Set(table.fieldSettings?.filter(({ filter }) => filter).map(workbookPivotAxisFieldKey));
  const slots = new Map<string, { row: number; column: number; fields: WorkbookPivotHeadingField[] }>();
  const placement = workbookPivotValuesAxis(table);
  const rowMeasure = placement.axis === "row" && table.values.length > 1
    ? workbookPivotAxisFields(table, table.rowFields.slice(0, placement.position)).length : undefined;
  const compact = table.reportLayout?.form === "compact";

  /** @param ref - A dimension on the axis. @param row - Sheet row. @param column - Sheet column. */
  function add(ref: (typeof rows)[number], row: number, column: number): void {
    const { field, level, memberLevel = 1 } = ref;
    const name = table.cache.fields[field]!;
    const groups = table.memberGroups?.find(group => group.field === field);
    const group = memberLevel === 1 ? groups : groups?.parents?.[memberLevel - 2];
    const caption = level === "members" ? group?.caption ?? name + " 分组" + (memberLevel > 1 ? " " + memberLevel : "")
      : level ? name + " · " + workbookPivotDateUnitLabels[level] : name;
    const key = row + ":" + column;
    const slot = slots.get(key);
    if (slot) slot.fields.push({ ...ref, caption });
    else slots.set(key, { row, column, fields: [{ ...ref, caption }] });
  }

  const firstHeader = startRow + filterRows;
  rows.forEach((ref, index) => {
    const offset = compact ? Number(rowMeasure === 0) : index + Number(rowMeasure !== undefined && rowMeasure <= index);
    add(ref, firstHeader + headerRows - 1, startColumn + offset);
  });
  if (columns.length) {
    const left = Math.min(endColumn, startColumn + Math.max(1, labelColumns));
    const separate = table.reportLayout && !compact;
    columns.forEach((ref, index) => add(ref, firstHeader, Math.min(endColumn, left + (separate ? index : 0))));
  }
  headings = Object.freeze([...slots.values()].map(({ row, column, fields }) =>
    Object.freeze({ row, column, fields: Object.freeze(fields), filtered: fields.some(ref => filters.has(workbookPivotAxisFieldKey(ref))) })));
  byTable.set(table, headings);
  return headings;
}
