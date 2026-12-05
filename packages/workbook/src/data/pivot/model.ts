import { validate as validateUuid } from "uuid";
import { copyWorkbookPivotDisplay } from "./display/model";
import { copyWorkbookPivotFieldSettings } from "./field-settings/model";
import { WorkbookError } from "../../model/error";
import { validateWorkbookRange, workbookRangeSize, workbookRangesOverlap } from "../../model/range";
import { copyWorkbookPivotCollapsedItems } from "./hierarchy/fields";
import { expandedWorkbookPivotFieldCount } from "./axis";
import { checkWorkbookPivotSource, copyWorkbookPivotCache, copyWorkbookPivotValue, maximumWorkbookPivotCells, workbookPivotKey } from "./cache";
import { copyWorkbookPivotCalculatedFields } from "./calculated/model";
import { workbookPivotFieldNames } from "./calculated/names";
import { prepareWorkbookPivotCalculator } from "./calculated/runtime";
import { copyWorkbookPivotDateGroups, workbookPivotDateGroupKind } from "./calendar/model";
import { copyWorkbookPivotMemberGroups } from "./members/model";
import { copyWorkbookPivotNumberGroups, workbookPivotNumberSources } from "./number/model";
import { copyWorkbookPivotReportPresentation } from "./report/presentation";
import { copyWorkbookPivotSlicer, maximumWorkbookPivotSlicerViews } from "./slicer/model";
import type { WorkbookPivotAggregate, WorkbookPivotFieldItemOrder, WorkbookPivotLayout, WorkbookPivotSummary, WorkbookPivotTable } from "./types";

/** Supported native statistical functions. */
export const workbookPivotAggregates = ["sum", "count", "countNumbers", "average", "min", "max",
  "product", "stdev", "stdevp", "variance", "variancep"] as const satisfies readonly WorkbookPivotAggregate[];
/** Limits of one authoring configuration. */
export const maximumWorkbookPivotAxisFields = 8;
/** Limit of the editable object catalog. */
export const maximumWorkbookPivotTables = 128;

/** Worksheet labels shared by measure captions and field controls. */
export const workbookPivotAggregateLabels: Readonly<Record<WorkbookPivotAggregate, string>> = Object.freeze({
  sum: "求和", count: "计数", countNumbers: "数字计数", average: "平均值", min: "最小值", max: "最大值",
  product: "乘积", stdev: "标准偏差", stdevp: "总体标准偏差", variance: "方差", variancep: "总体方差"
});

/** @param layout - Candidate layout. @param sourceFields - Available source captions. @returns Checked and detached placements. */
export function copyWorkbookPivotLayout(layout: WorkbookPivotLayout, sourceFields: readonly string[]): WorkbookPivotLayout {
  const { rowFields, columnFields, values, filters, totalRow, totalColumn, valuesAxis, valuesHeaderRow, reportLayout, showDetails, showExpandCollapse } = layout;
  const calculatedFields = copyWorkbookPivotCalculatedFields(sourceFields, layout.calculatedFields);
  const fields = workbookPivotFieldNames(sourceFields, calculatedFields);
  const grouping = [...rowFields, ...columnFields];
  const axis = [...grouping, ...filters.map(filter => filter.field)];
  const placements = [rowFields, columnFields, filters, values];
  if (values.length === 0 || placements.some(placement => placement.length > maximumWorkbookPivotAxisFields)
    || new Set(axis).size !== axis.length
    || axis.some(field => !Number.isInteger(field) || field < 0 || field >= sourceFields.length)
    || values.some(({ field }) => !Number.isInteger(field) || field < 0 || field >= fields.length)
    || totalRow !== undefined && typeof totalRow !== "boolean"
    || totalColumn !== undefined && typeof totalColumn !== "boolean" || showDetails !== undefined && typeof showDetails !== "boolean"
    || showExpandCollapse !== undefined && typeof showExpandCollapse !== "boolean"
    || valuesHeaderRow !== undefined && typeof valuesHeaderRow !== "boolean") {
    throw new WorkbookError("invalid-input", "请选择有效的行、列、筛选器和值字段。");
  }
  if (valuesAxis !== undefined && (!valuesAxis || !["row", "column"].includes(valuesAxis.axis)
    || !Number.isInteger(valuesAxis.position) || valuesAxis.position < 0
    || valuesAxis.position > (valuesAxis.axis === "row" ? rowFields.length : columnFields.length))) {
    throw new WorkbookError("invalid-input", "请将数值轴放在行或列的字段边界上。");
  }
  if (reportLayout !== undefined && (!reportLayout || !["tabular", "outline", "compact"].includes(reportLayout.form)
    || typeof reportLayout.repeatLabels !== "boolean")) {
    throw new WorkbookError("invalid-input", "请选择有效的透视表布局和标签显示方式。");
  }
  const captions = new Set(fields.map(field => field.toUpperCase()));
  const measures = values.map(({ field, aggregate, caption, display }) => {
    if (!workbookPivotAggregates.includes(aggregate)) throw new WorkbookError("invalid-input", "数据透视表使用了无效的汇总方式。");
    if (field >= sourceFields.length && aggregate !== "sum") {
      throw new WorkbookError("invalid-input", "计算字段引用每个源字段的求和，值区请选择求和。");
    }
    const base = caption?.trim() || workbookPivotAggregateLabels[aggregate] + "项: " + fields[field];
    let label = base;
    let suffix = 2;
    if (caption === undefined) while (captions.has(label.toUpperCase())) label = base + " " + suffix++;
    if (label.length > 255 || captions.has(label.toUpperCase()) || /[\u0000-\u001f]/u.test(label)) {
      throw new WorkbookError("invalid-input", "值字段名称需要与源字段和其他值字段名称区分。");
    }
    captions.add(label.toUpperCase());
    return Object.freeze({ field, aggregate, ...(caption !== undefined && { caption: label }),
      ...(display !== undefined && { display: copyWorkbookPivotDisplay(display, grouping) }) });
  });
  const subtotals = layout.subtotals ?? [];
  if (subtotals.length > grouping.length || new Set(subtotals.map(item => item.field)).size !== subtotals.length
    || subtotals.some(({ field, aggregate }) => !grouping.includes(field)
      || aggregate !== "automatic" && !workbookPivotAggregates.includes(aggregate))) {
    throw new WorkbookError("invalid-input", "请为每个行列字段选择一个有效的小计方式。");
  }
  const fieldItemOrder = copyFieldItemOrder(layout.fieldItemOrder ?? [], grouping);
  const dateGroups = copyWorkbookPivotDateGroups(layout.dateGroups ?? [], grouping);
  const numberGroups = copyWorkbookPivotNumberGroups(layout.numberGroups ?? [], grouping);
  const memberGroups = copyWorkbookPivotMemberGroups(layout.memberGroups ?? [], grouping);
  const groupedFields = [...dateGroups, ...numberGroups, ...memberGroups].map(({ field }) => field);
  if (new Set(groupedFields).size !== groupedFields.length) {
    throw new WorkbookError("invalid-input", "每个字段只能使用一种分组方式。");
  }
  for (const fields of [rowFields, columnFields]) {
    const expanded = expandedWorkbookPivotFieldCount({ ...layout, dateGroups, memberGroups }, fields);
    if (expanded > maximumWorkbookPivotAxisFields) {
      throw new WorkbookError("resource-limit", "分组展开后，行或列轴的字段数量超出上限。");
    }
  }
  const groupedLayout = { ...layout, dateGroups, numberGroups, memberGroups };
  const collapsedItems = copyWorkbookPivotCollapsedItems(groupedLayout);
  const fieldSettings = copyWorkbookPivotFieldSettings(groupedLayout, sourceFields.length);
  const reportPresentation = copyWorkbookPivotReportPresentation(groupedLayout);
  return Object.freeze({
    rowFields: Object.freeze([...rowFields]), columnFields: Object.freeze([...columnFields]),
    values: Object.freeze(measures), filters: Object.freeze(filters.map(({ field, equals }) =>
      Object.freeze({ field, ...(equals !== undefined && { equals: copyWorkbookPivotValue(equals) }) }))),
    ...(calculatedFields.length && { calculatedFields }),
    ...(valuesHeaderRow === true && { valuesHeaderRow }),
    ...(reportLayout && { reportLayout: Object.freeze({ form: reportLayout.form, repeatLabels: reportLayout.repeatLabels }) }),
    ...(reportPresentation && { reportPresentation }),
    ...(valuesAxis && (valuesAxis.axis === "row" || valuesAxis.position !== columnFields.length)
      && { valuesAxis: Object.freeze({ axis: valuesAxis.axis, position: valuesAxis.position }) }),
    ...(subtotals.length && { subtotals: Object.freeze([...subtotals].sort((left, right) => left.field - right.field)
      .map(({ field, aggregate }) => Object.freeze({ field, aggregate }))) }),
    ...(fieldItemOrder.length && { fieldItemOrder }),
    ...(fieldSettings.length && { fieldSettings }),
    ...(dateGroups.length && { dateGroups }),
    ...(numberGroups.length && { numberGroups }),
    ...(memberGroups.length && { memberGroups }),
    ...(collapsedItems.length && { collapsedItems }),
    ...(showExpandCollapse === false && { showExpandCollapse }),
    ...(totalRow === false && { totalRow }), ...(totalColumn === false && { totalColumn }), ...(showDetails === false && { showDetails })
  });
}

/** @param order - Member order from a saved native layout. @param grouping - Fields assigned to the axes.
 * @returns Unique, bounded preferences independent of the source record order. */
function copyFieldItemOrder(order: readonly WorkbookPivotFieldItemOrder[], grouping: readonly number[]): readonly WorkbookPivotFieldItemOrder[] {
  if (order.length > grouping.length || order.reduce((count, { items }) => count + items.length, 0) > maximumWorkbookPivotCells
    || new Set(order.map(({ field }) => field)).size !== order.length) {
    throw new WorkbookError("invalid-input", "无效的数据透视表成员顺序。");
  }
  return Object.freeze([...order].sort((left, right) => left.field - right.field).map(({ field, items }) => {
    const ordered = items.map(copyWorkbookPivotValue);
    if (!grouping.includes(field) || new Set(ordered.map(workbookPivotKey)).size !== ordered.length) {
      throw new WorkbookError("invalid-input", "数据透视表成员顺序与行列字段不匹配。");
    }
    return Object.freeze({ field, items: Object.freeze(ordered) });
  }));
}

/** @param cache - Cache fields in source order. @param values - Validated measures. @returns Unique native measure captions. */
export function workbookPivotCaptions(cache: { readonly fields: readonly string[] }, values: WorkbookPivotLayout["values"]): readonly string[] {
  const used = new Set(cache.fields.map(field => field.toUpperCase()));
  return values.map(({ field, aggregate, caption }) => {
    const base = caption ?? workbookPivotAggregateLabels[aggregate] + "项: " + cache.fields[field]!;
    let unique = base;
    let suffix = 2;
    if (caption === undefined) while (used.has(unique.toUpperCase())) unique = base + " " + suffix++;
    used.add(unique.toUpperCase());
    return unique;
  });
}

/** @param table - Native pivot settings and cached data at a single revision. @returns Validated immutable state. */
export function copyWorkbookPivot(table: WorkbookPivotTable): WorkbookPivotTable {
  const { id, source, output } = table;
  const name = table.name.trim();
  const width = checkWorkbookPivotSource(source);
  validateWorkbookRange(output);
  if (!validateUuid(id) || !name || name.length > 255 || /[\u0000-\u001f]/u.test(name)
    || workbookRangeSize(output) > maximumWorkbookPivotCells || workbookRangesOverlap(source, output)) {
    throw new WorkbookError("invalid-input", "无效的数据透视表名称、布局或输出区域。");
  }
  const cache = copyWorkbookPivotCache(table.cache, width);
  const layout = copyWorkbookPivotLayout(table, cache.fields);
  if (layout.calculatedFields?.length) prepareWorkbookPivotCalculator(cache.fields, layout.calculatedFields, []);
  for (const group of layout.dateGroups ?? []) workbookPivotDateGroupKind(cache, group);
  if (layout.numberGroups?.some(({ field }) => !workbookPivotNumberSources(cache).has(field))) {
    throw new WorkbookError("invalid-input", "数值分组需要完整的数值字段。");
  }
  if ((table.slicers?.length ?? 0) > maximumWorkbookPivotSlicerViews) throw new WorkbookError("resource-limit", "数据透视表的切片器数量已达上限。");
  return Object.freeze({ id: id.toLowerCase(), name, source: Object.freeze({ ...source }), output: Object.freeze({ ...output }), cache,
    ...layout, ...(table.slicers?.length && { slicers: Object.freeze(table.slicers.map(copyWorkbookPivotSlicer)) }) });
}

/** @param table - Published table. @returns Directory information without raw cached rows. */
export function summarizeWorkbookPivot(table: WorkbookPivotTable): WorkbookPivotSummary {
  const { cache, ...definition } = table;
  const numberFields = [...workbookPivotNumberSources(cache).keys()];
  return Object.freeze({ ...definition, fields: Object.freeze(workbookPivotFieldNames(cache.fields, table.calculatedFields)),
    ...(cache.dateFields && { dateFields: cache.dateFields }),
    ...(cache.timeFields && { timeFields: cache.timeFields }),
    ...(numberFields.length && { numberFields: Object.freeze(numberFields) }), records: cache.records.length });
}
