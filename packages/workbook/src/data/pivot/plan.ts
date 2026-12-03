import { WorkbookError } from "../../model/error";
import { validateWorkbookRange } from "../../model/range";
import type { WorkbookAddress, WorkbookRange } from "../../model/types";
import { maximumWorkbookPivotCells } from "./cache";
import { aggregateWorkbookPivot } from "./aggregate";
import { expandedWorkbookPivotFieldCount } from "./axis";
import { createWorkbookPivotExpansionPoints, repeatsWorkbookPivotPrefix } from "./hierarchy/points";
import { copyWorkbookPivotLayout, workbookPivotAggregateLabels } from "./model";
import { projectWorkbookPivotFields } from "./projection";
import { workbookPivotResultPresentation } from "./report/presentation";
import type { WorkbookPivotCache, WorkbookPivotGroup, WorkbookPivotLayout, WorkbookPivotPlan, WorkbookPivotResultValue, WorkbookPivotTable, WorkbookPivotValue } from "./types";
import { projectWorkbookPivotValues, workbookPivotValuesAxis } from "./values-axis";

const grandTotal = "总计";

/** @param value - Cache label. @returns Its displayed field item, preserving numeric and boolean cells. */
function display(value: WorkbookPivotValue): WorkbookPivotValue { return value === null ? "(空白)" : value; }

/** @param group - Detail or subtotal group. @param level - Field in the displayed prefix.
 * @param top - Whether the subtotal doubles as the group heading. @returns Its worksheet label. */
function groupLabel(group: WorkbookPivotGroup, level: number, top = false): WorkbookPivotValue {
  const label = display(group.items[level]!);
  if (!group.subtotal || level !== group.items.length - 1 || top && group.subtotal === "automatic") return label;
  return label + " " + (group.subtotal === "automatic" ? "汇总" : workbookPivotAggregateLabels[group.subtotal]);
}

/** @param group - Visible axis item. @param previous - Previous item on that axis. @param level - Generated group field depth.
 * @returns Whether the label is already displayed for the same parent prefix. */
function repeatsMemberLabel(group: WorkbookPivotGroup, previous: WorkbookPivotGroup | undefined, level: number): boolean {
  return !(group.subtotal && group.items.length === level + 1) && repeatsWorkbookPivotPrefix(group, previous, level);
}

/** @param level - Original grouping position. @param measure - Visible measure field offset. @returns Display slot. */
function labelSlot(level: number, measure: number | undefined): number {
  return level + Number(measure !== undefined && measure <= level);
}

/** @param layout - Validated layout. @param rows - Expanded row fields. @param columns - Expanded column fields.
 * @returns Geometry separating result values from filters, column headings and row labels. */
export function workbookPivotReportOffsets(layout: WorkbookPivotLayout, rows: number, columns: number) {
  const onRows = workbookPivotValuesAxis(layout).axis === "row";
  const multiple = layout.values.length > 1;
  const rowLabels = layout.reportLayout?.form === "compact" ? Math.min(rows, 1) : rows;
  return { labelColumns: rowLabels + Number(onRows && (multiple || !rows)),
    headerRows: columns ? 1 + columns + Number(!onRows && multiple) : 1 + Number(!onRows && multiple && layout.valuesHeaderRow === true),
    filterRows: layout.filters.length ? layout.filters.length + 1 : 0 };
}

/** @param table - Published native result and canonical grouping fields. @param address - A cell targeted by a user gesture.
 * @returns Whether the cell lies in the value rectangle, without reading or recomputing any records. */
export function isWorkbookPivotResultCell(table: WorkbookPivotTable, address: WorkbookAddress): boolean {
  const { output } = table;
  const { labelColumns, headerRows, filterRows } = workbookPivotReportOffsets(table,
    expandedWorkbookPivotFieldCount(table, table.rowFields), expandedWorkbookPivotFieldCount(table, table.columnFields));
  return address.sheetId === output.sheetId && address.row >= output.startRow + filterRows + headerRows && address.row <= output.endRow
    && address.column >= output.startColumn + labelColumns && address.column <= output.endColumn;
}

/** @param cache - Validated typed source records. @param settings - Ordered field choices.
 * @param anchor - First report filter, or the first header cell. @returns Exact placement, shape and result values. */
export function planWorkbookPivot(cache: WorkbookPivotCache, settings: WorkbookPivotLayout, anchor: WorkbookAddress): WorkbookPivotPlan {
  return compileWorkbookPivot(cache, settings, anchor).plan;
}

/** @param cache - Validated typed source records. @param settings - Ordered field choices.
 * @param anchor - First report filter, or the first header cell. @returns Worksheet geometry, typed members and raw summaries. */
export function compileWorkbookPivot(cache: WorkbookPivotCache, settings: WorkbookPivotLayout, anchor: WorkbookAddress) {
  const canonical = copyWorkbookPivotLayout(settings, cache.fields);
  const { fields, captions, layout, dateFields, numberFields, memberFields, member, refs, retained, blankRowFields } = projectWorkbookPivotFields(cache, canonical);
  const expansion = createWorkbookPivotExpansionPoints(anchor, refs);
  const groupedLabels = new Set(memberFields.map(({ field }) => field));
  const { rowFields, columnFields, values, filters } = layout;
  const { rows, columns, records, read, hasRecords } = aggregateWorkbookPivot(cache, layout, member, blankRowFields);
  const present = workbookPivotResultPresentation(layout.reportPresentation);
  const placement = workbookPivotValuesAxis(layout);
  const valuesOnRows = placement.axis === "row";
  const rowMeasure = valuesOnRows && values.length > 1 ? placement.position : undefined;
  const columnMeasure = !valuesOnRows && values.length > 1 ? placement.position : undefined;
  const singleRowLabel = valuesOnRows && values.length === 1 && !rowFields.length;
  const { reportLayout } = layout;
  const repeat = reportLayout?.repeatLabels;
  const compactColumn = reportLayout?.form === "compact" && rowFields.length ? Number(rowMeasure === 0) : undefined;
  const measureColumn = compactColumn !== undefined && rowMeasure !== undefined ? 1 - compactColumn : rowMeasure;
  const top = reportLayout !== undefined && reportLayout.form !== "tabular";
  const { labelColumns, headerRows, filterRows } = workbookPivotReportOffsets(layout, rowFields.length, columnFields.length);
  // Bound the measure projection by the required slots. Determine the exact footprint
  // after removing adjacent separators, before allocating the sheet cells.
  const measureRows = valuesOnRows ? values.length : 1;
  let requiredRows = filterRows + headerRows;
  for (const group of rows) {
    if (group.blank) continue;
    const leadingHeading = group.heading && rowMeasure !== undefined && group.items.length <= rowMeasure;
    requiredRows += leadingHeading ? 1 : measureRows;
  }
  const tableWidth = Math.max(labelColumns + columns.length * (valuesOnRows ? 1 : values.length), 1);
  const width = Math.max(tableWidth, filters.length ? 2 : 1);
  if (requiredRows * width > maximumWorkbookPivotCells) throw new WorkbookError("resource-limit", "透视表输出范围过大，请减少字段或筛选数据。");
  const rowEntries = projectWorkbookPivotValues(rows, rowMeasure, values.length);
  const height = filterRows + headerRows + rowEntries.length;
  const output = extent(anchor, height, width);
  if (height * width > maximumWorkbookPivotCells) throw new WorkbookError("resource-limit", "透视表输出范围过大，请减少字段或筛选数据。");
  const tableRange = extent({ ...anchor, row: anchor.row + filterRows }, height - filterRows, tableWidth);
  const columnEntries = projectWorkbookPivotValues(columns, columnMeasure, values.length);
  const compactLabels = compactColumn === undefined ? undefined : { column: compactColumn, indents: rowEntries.map(({ group }) =>
    group.blank ? 0 : Math.max(0, group.items.length - 1)) };
  const cells = Array.from({ length: height }, () => Array<WorkbookPivotResultValue>(width).fill(null));

  // The report filters occupy cells above the native table location. The same axes and
  // offsets describe the result cells and the serialized native field layout.
  filters.forEach(({ field, equals }, row) => {
    cells[row]![0] = cache.fields[field]!;
    cells[row]![1] = equals === undefined ? "(全部)" : display(equals);
  });
  const lastHeader = cells[filterRows + headerRows - 1]!;
  if (compactColumn === undefined) rowFields.forEach((field, column) => { lastHeader[labelSlot(column, rowMeasure)] = fields[field]!; });
  else lastHeader[compactColumn] = "行标签";
  if (measureColumn !== undefined) lastHeader[measureColumn] = "值";
  const firstHeader = cells[filterRows]!;
  if (columnFields.length) {
    if (!valuesOnRows) firstHeader[0] = columnMeasure === undefined ? captions[0]! : "值";
    const firstLabel = Math.max(1, labelColumns);
    if (firstLabel < tableWidth) {
      if (reportLayout?.form === "compact") firstHeader[firstLabel] = "列标签";
      else columnFields.slice(0, reportLayout ? tableWidth - firstLabel : 1).forEach((field, offset) => {
        firstHeader[firstLabel + offset] = fields[field]!;
      });
    }
  } else if (headerRows === 2) firstHeader[labelColumns] = "值";
  columnEntries.forEach(({ group, measure }, index) => {
    const column = labelColumns + index;
    const previous = columnEntries[index - 1]?.group;
    if (columnFields.length && (previous !== group || repeat === true)) {
      if (group.total) cells[filterRows + 1 + labelSlot(0, columnMeasure)]![column] = grandTotal;
      else group.items.forEach((_, level) => {
        if (repeat === true || repeat === undefined && !groupedLabels.has(columnFields[level]!) || !repeatsMemberLabel(group, previous, level)) {
          const row = filterRows + 1 + labelSlot(level, columnMeasure);
          cells[row]![column] = groupLabel(group, level);
          expansion.add("column", columnFields, group, previous, level, row, column);
        }
      });
    }
    if (columnMeasure !== undefined) {
      const heading = columnFields.length ? cells[filterRows + 1 + columnMeasure]! : lastHeader;
      heading[column] = captions[measure!]!;
    } else if (!columnFields.length && rowMeasure === undefined && !singleRowLabel) {
      lastHeader[column] = captions[0]!;
    }
  });
  rowEntries.forEach(({ group, measure }, index) => {
    if (group.blank) return;
    const row = filterRows + headerRows + index;
    const line = cells[row]!;
    const prior = rowEntries[index - 1];
    if (group.total) line[compactColumn ?? labelSlot(0, rowMeasure)] = grandTotal;
    else if (compactColumn !== undefined && group.items.length) {
      const level = group.items.length - 1;
      line[compactColumn] = groupLabel(group, level, top);
      expansion.add("row", rowFields, group, prior?.group, level, row, compactColumn, top);
    } else group.items.forEach((_, level) => {
      const previous = rowMeasure !== undefined && rowMeasure <= level && measure !== prior?.measure ? undefined : prior?.group;
      if (repeat === true || repeat === undefined && !groupedLabels.has(rowFields[level]!) || !repeatsMemberLabel(group, previous, level)) {
        const column = labelSlot(level, rowMeasure);
        line[column] = groupLabel(group, level, top);
        expansion.add("row", rowFields, group, previous, level, row, column, top);
      }
    });
    if (measure !== undefined && measureColumn !== undefined || singleRowLabel) line[measureColumn ?? 0] = captions[measure ?? 0]!;
    if (group.heading) return;
    columnEntries.forEach((entry, column) => {
      line[labelColumns + column] = present(read(group, entry.group, measure ?? entry.measure ?? 0));
    });
  });
  const plan: WorkbookPivotPlan = { output, tableRange, headerRows, labelColumns, rowGroups: rows, columnGroups: columns,
    rowEntries, columnEntries, captions, layout, blankRowFields, dateFields, numberFields, memberFields, cells,
    expansionPoints: Object.freeze(expansion.points), ...(compactLabels && { compactLabels }) };
  return { plan, member, read, hasRecords, records, collapsedItems: retained };
}

/** @param point - Top-left worksheet cell. @param height - Result row count. @param width - Result column count.
 * @returns The supported worksheet rectangle. */
function extent({ sheetId, row, column }: WorkbookAddress, height: number, width: number): WorkbookRange {
  const range = { sheetId, startRow: row, startColumn: column, endRow: row + height - 1, endColumn: column + width - 1 };
  validateWorkbookRange(range);
  return range;
}
