import type { Element } from "@xmldom/xmldom";
import { maximumWorkbookPrintBreaks, workbookColumns, workbookRows } from "@quirekit/workbook";
import { child, children, isTrue, readIndex, spreadNs } from "../../opc/xml";
import { afterXlsxPrintElements, ensureXlsxPrintElement } from "./elements";

/** @param sheet - Source worksheet. @param axis - Direction of the broken grid axis.
 * @returns Manual full-axis boundaries supported by the workbook. */
export function readXlsxPrintBreaks(sheet: Element, axis: "row" | "column"): number[] {
  const name = axis === "row" ? "rowBreaks" : "colBreaks";
  const records = children(sheet, name);
  if (!records.length) return [];
  const [node] = records;
  const error = "工作表含局部或数据透视表原生分页符。";
  if (records.length !== 1 || node!.namespaceURI !== spreadNs ||
    Array.from(node!.attributes).some(attr => attr.namespaceURI || !["count", "manualBreakCount"].includes(attr.name))) {
    throw new Error(error);
  }
  const orthogonalEnd = (axis === "row" ? workbookColumns : workbookRows) - 1;
  const length = axis === "row" ? workbookRows : workbookColumns;
  const breaks: number[] = [];
  for (const item of children(node!)) {
    const manual = item.getAttribute("man"), pivot = item.getAttribute("pt");
    if (item.localName !== "brk" || item.namespaceURI !== spreadNs || children(item).length || isTrue(pivot)
      || Array.from(item.attributes).some(attr => attr.namespaceURI || !["id", "min", "max", "man", "pt"].includes(attr.name))
      || [manual, pivot].some(value => value !== null && !["0", "1", "false", "true"].includes(value))) throw new Error(error);
    if (!isTrue(manual)) continue;
    const position = readIndex(item, "id");
    const min = item.hasAttribute("min") ? readIndex(item, "min") : 0;
    if (!position || position >= length || min !== 0 || readIndex(item, "max") !== orthogonalEnd) throw new Error(error);
    breaks.push(position);
    if (breaks.length > maximumWorkbookPrintBreaks) throw new Error("工作表含超过 1026 个手工分页符。");
  }
  return breaks;
}

/** @param sheet - Mutable worksheet. @param axis - Break axis. @param breaks - Authored boundary positions. */
export function writeXlsxPrintBreaks(sheet: Element, axis: "row" | "column", breaks?: readonly number[]): void {
  const row = axis === "row";
  const name = row ? "rowBreaks" : "colBreaks";
  const prior = child(sheet, name);
  if (prior) sheet.removeChild(prior);
  if (!breaks?.length) return;
  const node = ensureXlsxPrintElement(sheet, name, row ? ["colBreaks", ...afterXlsxPrintElements] : afterXlsxPrintElements);
  node.setAttribute("count", String(breaks.length));
  node.setAttribute("manualBreakCount", String(breaks.length));
  for (const position of breaks) {
    const item = sheet.ownerDocument!.createElementNS(spreadNs, "brk");
    item.setAttribute("id", String(position));
    item.setAttribute("min", "0");
    item.setAttribute("max", String((row ? workbookColumns : workbookRows) - 1));
    item.setAttribute("man", "1");
    node.appendChild(item);
  }
}

/** @param sheet - Native sheet after a dimension or coordinate edit. */
export function discardXlsxAutomaticPrintBreaks(sheet: Element): void {
  for (const name of ["rowBreaks", "colBreaks"]) {
    const node = child(sheet, name);
    if (!node) continue;
    const records = children(node, "brk");
    const automatic = records.filter(record => !isTrue(record.getAttribute("man")));
    if (!automatic.length) continue;
    if (automatic.length === records.length) sheet.removeChild(node);
    else {
      for (const record of automatic) node.removeChild(record);
      const count = String(records.length - automatic.length);
      node.setAttribute("count", count);
      node.setAttribute("manualBreakCount", count);
    }
  }
}
