/** Native package relationship and media type for one worksheet's saved view definitions. */
export const xlsxNamedViewRelationship = "http://schemas.microsoft.com/office/2019/04/relationships/namedSheetView";
export const xlsxNamedViewContentType = "application/vnd.ms-excel.namedsheetviews+xml";
export const xlsxNamedViewNs = "http://schemas.microsoft.com/office/spreadsheetml/2019/namedsheetviews";

/** @returns The diagnostic retained when a definition cannot be rewritten faithfully. */
export function unsupportedXlsxNamedView(): Error { return new Error("命名视图包含暂未支持的筛选或排序定义。"); }

/** @param id - Workbook GUID without braces. @returns SpreadsheetML's GUID spelling. */
export function xlsxViewGuid(id: string): string { return `{${id.toUpperCase()}}`; }
import type { Element } from "@xmldom/xmldom";
import { readXlsxRevisionGuid } from "../../../opc/revision";
import { readIndex } from "../../../opc/xml";
import type { XlsxNamedViewFilterOwner } from "./types";


/** @param parent - View definition parent. @param name - Local element name. @returns The inserted element. */
export function appendXlsxNamedViewElement(parent: Element, name: string): Element {
  const node = parent.ownerDocument!.createElementNS(xlsxNamedViewNs, "xnsv:" + name);
  parent.appendChild(node);
  return node;
}

/** @param node - Named filter or sort column record. @param owner - Reconciled AutoFilter.
 * @returns Relative column index, giving native table column identities precedence. */
export function readXlsxNamedViewColumn(node: Element, owner: XlsxNamedViewFilterOwner): number {
  const id = readXlsxRevisionGuid(node.getAttribute("id"));
  if (node.hasAttribute("id") && !id) throw unsupportedXlsxNamedView();
  const matches = id === undefined ? [] : (owner.columnUids ?? []).flatMap((uid, index) => uid === id ? [index] : []);
  const index = matches.length === 1 ? matches[0] : matches.length === 0 ? readIndex(node, "colId") : undefined;
  if (index === undefined || index > owner.range.endColumn - owner.range.startColumn) throw unsupportedXlsxNamedView();
  return index;
}
