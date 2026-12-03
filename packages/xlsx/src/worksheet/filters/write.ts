import type { Document, Element } from "@xmldom/xmldom";
import { combineWorkbookFilteredRows, formatWorkbookRange, hasWorkbookFilterConditions, type WorkbookAutoFilter, type WorkbookSheet } from "@quirekit/workbook";
import { preserveXlsxFilterUid } from "../../opc/revision";
import { child, children, rootOf, spreadNs } from "../../opc/xml";
import type { XlsxDifferentialStyle } from "../../styles/types";
import type { XlsxWriteOptions } from "../../types";
import { appendOrdered, indexRows } from "../positions";
import { encodeXlsxText } from "../text";
import { writeXlsxColorFilter } from "./color";
import { writeXlsxIconFilter } from "./icon";
import { writeXlsxRelativeDateFilter } from "./relative-dates";
import { wpsFilterNamespace, xlsxFilterOperator } from "./rules";
import { needsXlsxFilterVisibility, writeXlsxFilterVisibility } from "./visibility";

/** SpreadsheetML siblings following the worksheet AutoFilter. */
export const worksheetAfterAutoFilter = new Set([
  "sortState", "dataConsolidate", "customSheetViews", "mergeCells", "phoneticPr", "conditionalFormatting", "dataValidations", "hyperlinks",
  "printOptions", "pageMargins", "pageSetup", "headerFooter", "rowBreaks", "colBreaks", "customProperties", "cellWatches", "ignoredErrors",
  "smartTags", "drawing", "legacyDrawing", "legacyDrawingHF", "picture", "oleObjects", "controls", "webPublishItems", "tableParts", "extLst"
]);

/** @param document - Worksheet after any cell and row moves. @param previousHidden - Previously filtered rows in current coordinates.
 * @param sheet - Current inputs and worksheet filter. @param tableFilters - Independent active table filters.
 * @param manual - Independently hidden rows. @param options - Formula caches at the saved revision.
 * @param addStyle - Registers a filter's differential format in the shared style part. */
export function writeXlsxAutoFilter(
  document: Document, previousHidden: readonly number[], sheet: WorkbookSheet, tableFilters: readonly WorkbookAutoFilter[],
  manual: ReadonlySet<number>, options: XlsxWriteOptions,
  addStyle: (style: XlsxDifferentialStyle) => number
): void {
  const filter = sheet.autoFilter;
  const active = [...(hasWorkbookFilterConditions(filter) ? [filter] : []), ...tableFilters];
  const worksheet = rootOf(document, spreadNs, "worksheet");
  const data = child(worksheet, "sheetData")!;
  const rows = indexRows(data);
  const mask = new Set(combineWorkbookFilteredRows(active));
  for (const row of previousHidden) if (!mask.has(row) && !manual.has(row)) rows.get(row)?.removeAttribute("hidden");
  for (const row of mask) {
    const record = rows.get(row) ?? document.createElementNS(spreadNs, "row");
    record.setAttribute("r", String(row + 1));
    record.setAttribute("hidden", "1");
    rows.set(row, record);
  }
  appendOrdered(data, rows);

  const earlier = child(worksheet, "autoFilter");
  if (earlier) worksheet.removeChild(earlier);
  const properties = child(worksheet, "sheetPr");
  if (active.length) {
    const sheetPr = properties ?? document.createElementNS(spreadNs, "sheetPr");
    sheetPr.setAttribute("filterMode", "1");
    if (!properties) worksheet.insertBefore(sheetPr, worksheet.firstChild);
  } else properties?.removeAttribute("filterMode");
  writeXlsxFilterVisibility(worksheet, active.length > 1 || active.some(entry => needsXlsxFilterVisibility(sheet, manual, options, entry))
    ? active : [], manual);
  if (!filter || filter.advanced) return;
  const node = makeXlsxAutoFilter(document, filter, addStyle);
  preserveXlsxFilterUid(earlier, node);
  const insertion = children(worksheet).find(element => worksheetAfterAutoFilter.has(element.localName ?? ""));
  worksheet.insertBefore(node, insertion ?? null);
}

/** @param document - Mutable worksheet XML. @param filter - Canonical criteria.
 * @param addStyle - Registers a filter color in the styles part. @returns Standard SpreadsheetML AutoFilter element. */
export function makeXlsxAutoFilter(document: Document, filter: WorkbookAutoFilter, addStyle: (style: XlsxDifferentialStyle) => number): Element {
  const node = document.createElementNS(spreadNs, "autoFilter");
  node.setAttribute("ref", formatWorkbookRange(filter.range));
  if (filter.followUsedRows !== undefined) {
    node.setAttributeNS("http://www.w3.org/2000/xmlns/", "xmlns:etc", wpsFilterNamespace);
    node.setAttributeNS("http://schemas.openxmlformats.org/markup-compatibility/2006", "mc:Ignorable", "etc");
    node.setAttributeNS(wpsFilterNamespace, "etc:filterBottomFollowUsedRange", filter.followUsedRows ? "1" : "0");
  }
  for (const { column, rule, cutoff, dateWindow } of filter.columns) {
    const selected = document.createElementNS(spreadNs, "filterColumn");
    selected.setAttribute("colId", String(column - filter.range.startColumn));
    if (rule.kind === "color") {
      writeXlsxColorFilter(document, selected, rule, addStyle);
    } else if (rule.kind === "icon") {
      writeXlsxIconFilter(document, selected, rule);
    } else if (rule.kind === "relativeDate") {
      selected.appendChild(writeXlsxRelativeDateFilter(document, rule, dateWindow));
    } else if (rule.kind === "values") {
      const list = document.createElementNS(spreadNs, "filters");
      if (rule.blanks) list.setAttribute("blank", "1");
      for (const value of rule.values) {
        const item = document.createElementNS(spreadNs, "filter");
        item.setAttribute("val", encodeXlsxText(value));
        list.appendChild(item);
      }
      for (const group of rule.dates ?? []) {
        const [year, month, day] = group.split("-");
        const item = document.createElementNS(spreadNs, "dateGroupItem");
        item.setAttribute("year", year!);
        item.setAttribute("dateTimeGrouping", day ? "day" : month ? "month" : "year");
        if (month) item.setAttribute("month", String(Number(month)));
        if (day) item.setAttribute("day", String(Number(day)));
        list.appendChild(item);
      }
      selected.appendChild(list);
    } else if (rule.kind === "rank") {
      const rank = document.createElementNS(spreadNs, "top10");
      rank.setAttribute("top", rule.order === "top" ? "1" : "0");
      rank.setAttribute("percent", rule.unit === "percent" ? "1" : "0");
      rank.setAttribute("val", String(rule.count));
      if (cutoff !== undefined) rank.setAttribute("filterVal", String(cutoff));
      selected.appendChild(rank);
    } else {
      const list = document.createElementNS(spreadNs, "customFilters");
      if (rule.join === "all") list.setAttribute("and", "1");
      for (const { operator, value } of rule.conditions) {
        const item = document.createElementNS(spreadNs, "customFilter");
        item.setAttribute("operator", xlsxFilterOperator[operator]);
        item.setAttribute("val", encodeXlsxText(value));
        list.appendChild(item);
      }
      selected.appendChild(list);
    }
    node.appendChild(selected);
  }
  return node;
}
