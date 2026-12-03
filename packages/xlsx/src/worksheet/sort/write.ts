import type { Document, Element } from "@xmldom/xmldom";
import { copyWorkbookWorksheetSorts, formatWorkbookRange, sameWorkbookSortState, workbookSortKeyRange,
  type WorkbookRange, type WorkbookSheet, type WorkbookSortState } from "@quirekit/workbook";
import { child, children, rootOf, spreadNs } from "../../opc/xml";
import { xlsxColorDifferential } from "../../styles/differential";
import type { XlsxDifferentialStyle } from "../../styles/types";
import { makeXlsxIconReference } from "../conditional/icon-reference";
import { worksheetAfterAutoFilter } from "../filters/write";
import { encodeXlsxText } from "../text";

/** @param document - Current worksheet XML. @param previous - Original sheet that owned this part.
 * @param sheet - Successor checkpoint. @param filterRebuilt - Whether this write replaced the ordinary AutoFilter.
 * @param addStyle - Registers the color used by a sort key. */
export function writeXlsxWorksheetSorts(document: Document, previous: WorkbookSheet | undefined, sheet: WorkbookSheet,
  filterRebuilt: boolean, addStyle: (style: XlsxDifferentialStyle) => number): void {
  if (!previous?.sorts && !sheet.sorts) return;
  const worksheet = rootOf(document, spreadNs, "worksheet");
  const next = copyWorkbookWorksheetSorts(sheet.sorts, sheet.id, sheet.autoFilter?.range);
  const earlier = previous?.sorts;
  if (!sameWorkbookSortState(earlier?.worksheet, next?.worksheet)) {
    const anchor = children(worksheet).find(node => node.localName !== "sortState" && worksheetAfterAutoFilter.has(node.localName ?? "")) ?? null;
    writeXlsxOwnerSort(document, worksheet, earlier?.worksheet, next?.worksheet, anchor, addStyle);
  }
  const filter = child(worksheet, "autoFilter");
  if (filter && (filterRebuilt || !sameWorkbookSortState(earlier?.filter, next?.filter))) {
    writeXlsxOwnerSort(document, filter, earlier?.filter, next?.filter, child(filter, "extLst") ?? null, addStyle);
  }
}

/** @param document - Mutable SpreadsheetML part. @param owner - Worksheet, table or filter.
 * @param previous - Known original definition. @param next - Criteria to write, if any.
 * @param anchor - Following child in the SpreadsheetML sequence. @param addStyle - Shared differential palette. */
export function writeXlsxOwnerSort(document: Document, owner: Element, previous: WorkbookSortState | undefined, next: WorkbookSortState | undefined,
  anchor: Element | null, addStyle: (style: XlsxDifferentialStyle) => number): void {
  if (!previous && !next) return;
  const existing = child(owner, "sortState");
  if (existing && !previous) throw new Error("无法替换尚未支持的原生排序条件。");
  if (!next) {
    if (existing) owner.removeChild(existing);
    return;
  }
  const state = document.createElementNS(spreadNs, "sortState");
  state.setAttribute("ref", formatWorkbookRange(next.range));
  if (next.axis === "column") state.setAttribute("columnSort", "1");
  if (next.caseSensitive) state.setAttribute("caseSensitive", "1");
  if (next.sortMethod) state.setAttribute("sortMethod", next.sortMethod);
  for (const key of next.keys) {
    const native = "icon" in key ? makeXlsxIconReference(document, "sortCondition", key.icon) : undefined;
    const condition = native?.leaf ?? document.createElementNS(spreadNs, "sortCondition");
    writeXlsxSortCondition(condition, next.range, key, addStyle);
    state.appendChild(native?.content ?? condition);
  }
  if (existing) owner.replaceChild(state, existing);
  else owner.insertBefore(state, anchor);
}

/** @param condition - Native sort condition in the owner's namespace. @param range - Sortable records.
 * @param key - Value, color or icon priority. @param addStyle - Color style registration for this owner. */
export function writeXlsxSortCondition(condition: Element, range: WorkbookRange, key: WorkbookSortState["keys"][number],
  addStyle: (style: XlsxDifferentialStyle) => number): void {
  condition.setAttribute("ref", formatWorkbookRange(workbookSortKeyRange(range, key)));
  if ("icon" in key) {
    condition.setAttribute("sortBy", "icon");
    if (key.icon) {
      condition.setAttribute("iconSet", key.icon.set);
      condition.setAttribute("iconId", String(key.icon.index));
    }
    if (key.position === "last") condition.setAttribute("descending", "1");
  } else if ("source" in key) {
    condition.setAttribute("sortBy", key.source === "fill" ? "cellColor" : "fontColor");
    condition.setAttribute("dxfId", String(addStyle(xlsxColorDifferential(key.source, key.color))));
    if (key.position === "last") condition.setAttribute("descending", "1");
  } else {
    if (key.direction === "desc") condition.setAttribute("descending", "1");
    if (key.customList) condition.setAttribute("customList", encodeXlsxText(key.customList.join(",")));
  }
}
