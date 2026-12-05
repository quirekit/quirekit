import type { Element } from "@xmldom/xmldom";
import { copyWorkbookPivot, formatWorkbookRange, parseWorkbookRange, planWorkbookPivot, workbookPivotAggregates, workbookPivotAxisFieldRef,
  type WorkbookPivotFilter, type WorkbookPivotLayout, type WorkbookPivotMeasure, type WorkbookPivotTable } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, isTrue, readIndex } from "../../opc/xml";
import { decodeXlsxText } from "../../worksheet/text";
import { pivotMembers } from "../xml";
import type { XlsxPivotCache } from "../types";
import { readXlsxPivotAxes } from "./axes";
import { collapseXlsxPivotDateAxes } from "./dates";
import { collapseXlsxPivotMemberAxes } from "./members";
import { readXlsxPivotNumberGroups } from "./numbers";
import { collapseXlsxPivotDisplay, readXlsxPivotDisplay } from "./display";
import { readXlsxPivotFlag } from "./extension";
import { readXlsxPivotAxisSettings } from "./field-settings/filters";
import { nativePivotFunctions } from "./functions";
import { checkPivotFieldItems, checkPivotLayoutItems } from "./items";
import { readXlsxPivotPresentation } from "./presentation";
import { readXlsxPivotReportLayout } from "./report-layout";

/** @param root - Native table definition. @param owner - Destination worksheet ID. @param input - Associated cached data.
 * @returns Writable layout with the exact native result and filter region. */
export function readXlsxPivotDefinition(root: Element, owner: string, input: XlsxPivotCache): WorkbookPivotTable {
  const showDetails = root.hasAttribute("enableDrill") ? root.getAttribute("enableDrill") : "true";
  if (!hasKnownChildren(root, ["location", "pivotFields", "rowFields", "rowItems", "colFields", "colItems", "pageFields", "dataFields",
    "pivotTableStyleInfo", "filters", "extLst"])
    || !hasKnownAttributes(root, ["name", "cacheId", "dataCaption", "grandTotalCaption", "updatedVersion", "createdVersion", "minRefreshableVersion",
      "autoFormatId", "applyNumberFormats", "applyBorderFormats", "applyFontFormats", "applyPatternFormats", "applyAlignmentFormats", "applyWidthHeightFormats",
      "useAutoFormatting", "compact", "outline", "compactData", "outlineData", "dataOnRows", "dataPosition", "indent", "showDrill", "rowGrandTotals", "colGrandTotals",
      "multipleFieldFilters", "showHeaders", "enableDrill", "showMissing", "missingCaption", "showError", "errorCaption"])
    || !["0", "1", "false", "true"].includes(showDetails ?? "")) {
    throw new Error("数据透视表使用了未支持的布局或扩展。");
  }
  const values = pivotMembers(child(root, "dataFields"), "dataField").map(readMeasure);
  const placement = readXlsxPivotAxes(root, values.length);
  const { rowFields, columnFields } = placement;
  const reportLayout = readXlsxPivotReportLayout(root, rowFields, columnFields);
  const pageFields = pivotMembers(child(root, "pageFields"), "pageField");
  const axes = new Map<number, string>([
    ...rowFields.map(field => [field, "axisRow"] as const),
    ...columnFields.map(field => [field, "axisCol"] as const),
    ...pageFields.map(field => [readIndex(field, "fld") ?? -1, "axisPage"] as const)
  ]);
  // A shared numeric cache can group different fields in different reports. Inactive fields still use raw item indices.
  const cacheItems = input.shared.map((items, field) => axes.get(field) === "axisRow" || axes.get(field) === "axisCol"
    ? input.numberFields.get(field)?.items ?? items : items);
  const sourceWidth = input.cache.fields.length;
  const { items, subtotals, displayed: shared, folded, blankFields, axisSettings } = checkPivotFieldItems(root, cacheItems, axes, new Set(values.map(value => value.field)),
    new Set(input.memberFields.keys()), input.calculatedFields, sourceWidth);
  const filters = pageFields.map(page => readPageFilter(page, items, input));
  const numberGroups = readXlsxPivotNumberGroups(input, axes, items);
  const nativeLayout: WorkbookPivotLayout = { ...placement, filters, values, subtotals, numberGroups, reportLayout, showDetails: isTrue(showDetails),
    showExpandCollapse: readXlsxPivotFlag(root, "showDrill"),
    totalRow: !["0", "false"].includes(root.getAttribute("colGrandTotals") ?? ""),
    totalColumn: !["0", "false"].includes(root.getAttribute("rowGrandTotals") ?? "") };
  const collapsed = collapseXlsxPivotMemberAxes(collapseXlsxPivotDateAxes(nativeLayout, input, items), input, items, shared);
  const offsets = new Map([...input.calculatedFields.keys()].map((field, index) => [field, sourceWidth + index]));
  const collapsedItems = [...folded].map(([field, ordinals]) => ({
    ...workbookPivotAxisFieldRef(field, input.dateFields.get(field), input.memberFields.get(field)),
    items: ordinals.map(index => shared[field]![index]!)
  }));
  const reportPresentation = readXlsxPivotPresentation(root, nativeLayout, input, blankFields);
  const fieldSettings = readXlsxPivotAxisSettings(root, [...rowFields, ...columnFields], axisSettings, shared, input, values.length);
  let layout = { ...collapsed, collapsedItems, fieldSettings, reportPresentation, calculatedFields: [...input.calculatedFields.values()], values: values.map(measure => {
    const resolved = collapseXlsxPivotDisplay(measure, [rowFields, columnFields], input);
    if (measure.field < sourceWidth) return resolved;
    const field = offsets.get(measure.field);
    if (field === undefined) throw new Error("数据透视表的值字段未指向源列或计算字段。");
    return { ...resolved, field };
  }) };
  const location = child(root, "location");
  if (!location || !hasKnownChildren(location, [])
    || !hasKnownAttributes(location, ["ref", "firstHeaderRow", "firstDataRow", "firstDataCol", "rowPageCount", "colPageCount"])) {
    throw new Error("数据透视表缺少可定位的原生输出区域。");
  }
  const firstHeaderRow = readIndex(location, "firstHeaderRow");
  if (!columnFields.length && placement.valuesAxis?.axis === "column" && values.length > 1
    && firstHeaderRow === 1 && readIndex(location, "firstDataRow") === 2) {
    layout = { ...layout, valuesHeaderRow: true };
  }
  const range = parseWorkbookRange(owner, location.getAttribute("ref") ?? "");
  const filterRows = filters.length ? filters.length + 1 : 0;
  const anchor = { sheetId: owner, row: range.startRow - filterRows, column: range.startColumn };
  const plan = planWorkbookPivot(input.cache, layout, anchor);
  if ([...input.dateFields.values()].some(field => !plan.dateFields.some(level =>
    level.sourceField === field.sourceField && level.unit === field.unit && level.name === field.name))) {
    throw new Error("数据透视表日期组的本地字段名称冲突。");
  }
  if (formatWorkbookRange(plan.tableRange) !== formatWorkbookRange(range) || plan.headerRows !== readIndex(location, "firstDataRow")
    || firstHeaderRow !== 1 && (columnFields.length > 0 || firstHeaderRow !== 0)
    || plan.labelColumns !== readIndex(location, "firstDataCol") || (readIndex(location, "rowPageCount") ?? 0) !== filters.length
    || (readIndex(location, "colPageCount") ?? 0) !== Number(Boolean(filters.length))) {
    throw new Error("数据透视表缓存无法还原其原生区域。");
  }
  const style = child(root, "pivotTableStyleInfo");
  if (style && (!hasKnownAttributes(style, ["name", "showRowHeaders", "showColHeaders", "showRowStripes", "showColStripes", "showLastColumn"])
    || !hasKnownChildren(style, []) || style.getAttribute("name") !== "PivotStyleLight16"
    || ["showRowHeaders", "showColHeaders", "showLastColumn"].some(key => !isTrue(style.getAttribute(key)))
    || ["showRowStripes", "showColStripes"].some(key => isTrue(style.getAttribute(key))))) {
    throw new Error("数据透视表使用了未支持的原生样式。");
  }
  try {
    checkPivotLayoutItems(root, plan, nativeLayout, items, shared);
  } catch {
    // External producers can sort field items independently of the source cache. Accept the
    // resulting order only if it reconstructs all native tuples and subtotal positions.
    layout = { ...layout, fieldItemOrder: [...layout.rowFields, ...layout.columnFields].filter(field => !input.dateFields.has(field) && !input.numberFields.has(field)).map(field => ({
      field, items: items[field]!.map(index => shared[field]![index]!)
    })) };
    const ordered = planWorkbookPivot(input.cache, layout, anchor);
    checkPivotLayoutItems(root, ordered, nativeLayout, items, shared);
  }
  return copyWorkbookPivot({ id: uuidv4(), name: decodeXlsxText(root.getAttribute("name") ?? ""), source: input.source,
    output: plan.output, cache: input.cache, ...layout });
}

/** @param node - Native summary. @returns Supported measure with the native header caption. */
function readMeasure(node: Element): WorkbookPivotMeasure {
  const field = readIndex(node, "fld");
  const measure = node.getAttribute("subtotal") || "sum";
  const aggregate = workbookPivotAggregates.find(aggregate => nativePivotFunctions[aggregate].measure === measure);
  const caption = node.getAttribute("name");
  if (field === undefined || !aggregate || !caption
    || !hasKnownAttributes(node, ["name", "fld", "subtotal", "baseField", "baseItem", "showDataAs", "numFmtId"])) {
    throw new Error("数据透视表含未支持的汇总方式或数值格式。");
  }
  const display = readXlsxPivotDisplay(node);
  return { field, aggregate, caption: decodeXlsxText(caption), ...(display && { display }) };
}

/** @param node - Native report filter. @param items - Cache item mapping. @param input - Cached source.
 * @returns All items or the selected typed value. */
function readPageFilter(node: Element, items: readonly (readonly number[])[], input: XlsxPivotCache): WorkbookPivotFilter {
  const field = readIndex(node, "fld");
  const item = readIndex(node, "item");
  if (field === undefined || field >= items.length || !hasKnownAttributes(node, ["fld", "item", "hier"]) || !hasKnownChildren(node, [])
    || !["", "-1"].includes(node.getAttribute("hier") ?? "")
    || node.hasAttribute("item") && (item === undefined || items[field]![item] === undefined)) {
    throw new Error("数据透视表含未支持的筛选器。");
  }
  return { field, ...(item === undefined ? {} : { equals: input.shared[field]![items[field]![item]!]! }) };
}
