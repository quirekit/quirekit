import type { Element } from "@xmldom/xmldom";
import { isWorkbookPivotMeasureFilter, formatWorkbookRange, workbookPivotKey, workbookPivotValuesAxis, type WorkbookPivotAxisEntry, type WorkbookPivotPlan, type WorkbookPivotTable,
  type WorkbookPivotValue } from "@quirekit/workbook";
import { writePart } from "../../opc/xml";
import { encodeXlsxText } from "../../worksheet/text";
import { pivotAttributes, pivotChild, pivotXml } from "../xml";
import { writeXlsxPivotDisplay } from "./display";
import { writeXlsxPivotRepeat } from "./extension";
import { writeXlsxPivotSortScope, xlsxPivotMemberHidden } from "./field-settings/field";
import { writeXlsxPivotFilters } from "./field-settings/filters";
import { nativePivotFunctions, nativePivotSubtotalType } from "./functions";
import { pivotAxisMeasureMarker } from "./items";
import { xlsxPivotPresentationAttributes } from "./presentation";

/** @param path - Native table part. @param table - Committed layout and cache.
 * @param cacheId - Workbook-local cache ID. @param indexes - Shared item indexes in cache field order.
 * @param plan - Expanded output and date fields used to write the cache.
 * @param usesSlicer - Whether the native report is connected to a local slicer cache.
 * @returns Native pivot definition aligned with the saved worksheet cells. */
export function writeXlsxPivotDefinition(path: string, table: WorkbookPivotTable, cacheId: number,
  indexes: readonly ReadonlyMap<string, number>[], plan: WorkbookPivotPlan, usesSlicer = false): Uint8Array {
  const { rowFields, columnFields, filters, values } = plan.layout;
  const document = pivotXml("pivotTableDefinition", path);
  const root = document.documentElement!;
  const placement = workbookPivotValuesAxis(plan.layout);
  const rowMeasure = values.length > 1 && placement.axis === "row" ? placement.position : undefined;
  const columnMeasure = values.length > 1 && placement.axis === "column" ? placement.position : undefined;
  const { reportLayout } = plan.layout;
  const compact = reportLayout?.form === "compact";
  const top = reportLayout !== undefined && reportLayout.form !== "tabular";
  pivotAttributes(root, { name: encodeXlsxText(table.name), cacheId, dataCaption: "值", grandTotalCaption: "总计",
    createdVersion: reportLayout || usesSlicer ? 5 : 3, updatedVersion: reportLayout || usesSlicer ? 5 : 3, minRefreshableVersion: 3,
    compact, compactData: compact, outline: top, outlineData: top, indent: compact ? 1 : undefined,
    dataOnRows: placement.axis === "row" || undefined, dataPosition: plan.layout.valuesAxis?.position,
    rowGrandTotals: table.totalColumn !== false, colGrandTotals: table.totalRow !== false,
    showDrill: table.showExpandCollapse === false ? false : undefined,
    enableDrill: table.showDetails === false ? false : undefined,
    ...xlsxPivotPresentationAttributes(table.reportPresentation) });
  pivotChild(root, "location", { ref: formatWorkbookRange(plan.tableRange), firstHeaderRow: plan.headerRows > 1 ? 1 : 0,
    firstDataRow: plan.headerRows, firstDataCol: plan.labelColumns,
    rowPageCount: filters.length || undefined, colPageCount: filters.length ? 1 : undefined });

  const fields = pivotChild(root, "pivotFields", { count: indexes.length });
  const fieldAxes = new Map<number, string>([
    ...rowFields.map(field => [field, "axisRow"] as const),
    ...columnFields.map(field => [field, "axisCol"] as const),
    ...filters.map(({ field }) => [field, "axisPage"] as const)
  ]);
  const fieldsBySubtotal = new Map(plan.layout.subtotals?.map(({ field, aggregate }) => [field, aggregate]));
  const preferredOrder = new Map(plan.layout.fieldItemOrder?.map(({ field, items }) => [field, items]));
  const folded = new Map(plan.layout.collapsedItems?.map(({ field, items }) =>
    [field, new Set(items.map(workbookPivotKey))]));
  const blankFields = new Set(plan.blankRowFields);
  const byField = new Map(plan.layout.fieldSettings?.map(entry => [entry.field, entry]));
  const allFieldsAddBlankRows = table.reportPresentation?.blankRows === true;
  const ordinals = indexes.map((items, field) => {
    const axis = fieldAxes.get(field);
    const subtotal = fieldsBySubtotal.get(field);
    const settings = byField.get(field);
    const direction = typeof settings?.sort === "object" ? settings.sort.direction : settings?.sort;
    const membersFilter = settings?.filter?.kind === "members" ? settings.filter : undefined;
    const preference = preferredOrder.get(field);
    const ordered = preference ? orderFieldMembers(items, preference) : items;
    const calculated = field >= table.cache.fields.length
      && field < table.cache.fields.length + (plan.layout.calculatedFields?.length ?? 0);
    const node = pivotChild(fields, "pivotField", { axis, dataField: values.some(value => value.field === field) || undefined,
      showAll: false, defaultSubtotal: subtotal === "automatic", compact, outline: top,
      sortType: direction === "asc" ? "ascending" : direction === "desc" ? "descending" : "manual",
      measureFilter: isWorkbookPivotMeasureFilter(settings?.filter) || undefined,
      includeNewItemsInFilter: membersFilter?.mode === "exclude" || undefined,
      hideNewItems: membersFilter?.mode === "include" || undefined,
      insertBlankRow: !calculated && (allFieldsAddBlankRows || blankFields.has(field)) || undefined,
      ...(calculated && { dragToCol: false, dragToPage: false, dragToRow: false }),
      subtotalTop: subtotal ? top && axis === "axisRow" : undefined,
      ...(subtotal && subtotal !== "automatic" && { [nativePivotFunctions[subtotal].flag]: true }) });
    if (membersFilter || axis && (ordered.size || subtotal)) {
      const members = pivotChild(node, "items", { count: ordered.size + Number(Boolean(subtotal)) });
      const closed = folded.get(field);
      const isHidden = xlsxPivotMemberHidden(membersFilter);
      for (const [key, index] of ordered) pivotChild(members, "item", { x: index, h: isHidden(key) || undefined, sd: closed?.has(key) ? false : undefined });
      if (subtotal) pivotChild(members, "item", { t: nativePivotSubtotalType(subtotal) });
    }
    writeXlsxPivotSortScope(node, settings?.sort);
    if (reportLayout?.repeatLabels && (axis === "axisRow" || axis === "axisCol")) writeXlsxPivotRepeat(node, true, true);
    return preference ? new Map([...ordered.keys()].map((key, index) => [key, index])) : items;
  });

  // Each worksheet slot has the same item order as its native axis. Grouping items
  // refer to pivot field ordinals and the synthetic field refers to the measure list.
  if (rowFields.length || rowMeasure !== undefined) {
    writeAxisFields(root, "rowFields", rowFields, rowMeasure);
    writeAxisItems(root, "rowItems", rowFields, plan.rowEntries, rowMeasure, ordinals, top);
  }
  if (columnFields.length || columnMeasure !== undefined) {
    writeAxisFields(root, "colFields", columnFields, columnMeasure);
    writeAxisItems(root, "colItems", columnFields, plan.columnEntries, columnMeasure, ordinals);
  }
  if (filters.length) {
    const pages = pivotChild(root, "pageFields", { count: filters.length });
    for (const { field, equals } of filters) {
      pivotChild(pages, "pageField", { fld: field, hier: -1, item: equals === undefined ? undefined : ordinals[field]!.get(workbookPivotKey(equals)) });
    }
  }
  const measures = pivotChild(root, "dataFields", { count: values.length });
  values.forEach(({ field, aggregate, display }, index) => {
    const measure = pivotChild(measures, "dataField", {
      name: encodeXlsxText(plan.captions[index]!), fld: field, subtotal: nativePivotFunctions[aggregate].measure
    });
    writeXlsxPivotDisplay(measure, display);
  });
  pivotChild(root, "pivotTableStyleInfo", { name: "PivotStyleLight16", showRowHeaders: true, showColHeaders: true,
    showRowStripes: false, showColStripes: false, showLastColumn: true });
  writeXlsxPivotFilters(root, plan.layout.fieldSettings);
  if (reportLayout) writeXlsxPivotRepeat(root, reportLayout.repeatLabels);
  return writePart(document);
}

/** @param source - Cache indexes. @param preference - Ordered native field members.
 * @returns Cache indexes ordered by current field membership, then by source order for new entries. */
function orderFieldMembers(source: ReadonlyMap<string, number>, preference: readonly WorkbookPivotValue[]): ReadonlyMap<string, number> {
  const order = new Map<string, number>();
  for (const value of preference) {
    const key = workbookPivotKey(value);
    const index = source.get(key);
    if (index !== undefined) order.set(key, index);
  }
  for (const [key, index] of source) if (!order.has(key)) order.set(key, index);
  return order;
}

/** @param root - Native definition. @param name - Axis element. @param fields - Grouping fields.
 * @param position - Boundary of the synthetic Values field, when visible. */
function writeAxisFields(root: Element, name: string, fields: readonly number[], position: number | undefined): void {
  const indexes = [...fields];
  if (position !== undefined) indexes.splice(position, 0, -2);
  const axis = pivotChild(root, name, { count: indexes.length });
  for (const index of indexes) pivotChild(axis, "field", { x: index });
}

/** @param root - Native definition. @param name - Axis item element. @param fields - Grouping fields.
 * @param entries - Ordered display slots. @param position - Optional measure field boundary.
 * @param indexes - Cache item indexes aligned to native pivot field items. @param top - Whether the row item is a leading parent. */
function writeAxisItems(root: Element, name: string, fields: readonly number[], entries: readonly WorkbookPivotAxisEntry[],
  position: number | undefined, indexes: readonly ReadonlyMap<string, number>[], top = false): void {
  const list = pivotChild(root, name, { count: entries.length });
  for (const { group, measure } of entries) {
    const type = group.total ? "grand" : group.blank ? "blank" : group.subtotal && !top ? nativePivotSubtotalType(group.subtotal) : undefined;
    const item = pivotChild(list, "i", { t: type, i: measure || undefined });
    if (group.total) {
      pivotChild(item, "x");
      continue;
    }
    const members = group.items.map((value, offset) => indexes[fields[offset]!]!.get(workbookPivotKey(value)));
    const marker = pivotAxisMeasureMarker(group, position);
    if (marker !== undefined) members.splice(marker, 0, measure);
    for (const member of members) pivotChild(item, "x", { v: member });
  }
}
