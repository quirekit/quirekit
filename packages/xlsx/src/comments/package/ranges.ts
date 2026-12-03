import type { Element } from "@xmldom/xmldom";
import { formatWorkbookRange, parseWorkbookRange, workbookCommentCellRange, workbookRangesOverlap, workbookRangeSize,
  type WorkbookCommentThread, type WorkbookRange } from "@quirekit/workbook";
import { hasKnownAttributes } from "../../opc/shape";
import { child, children, spreadNs } from "../../opc/xml";
import { commentReference, commentUuid, invalidXlsxComment } from "../xml";

const namespace = "urn:quirekit:spreadsheet:comment-ranges:1";

/** @param element - Worksheet extension. @returns Whether it is a recognized comment-range envelope. */
export function isXlsxCommentRangeExtension(element: Element): boolean {
  const [body, ...other] = children(element);
  return element.namespaceURI === spreadNs && element.localName === "ext" && element.getAttribute("uri") === namespace
    && body?.namespaceURI === namespace && body.localName === "ranges" && other.length === 0;
}

/** @param worksheet - Original sheet. @param sheetId - Current canonical worksheet identity.
 * @param threads - Threads established by native comments and legacy placeholders.
 * @returns Native discussions with the associated ranges restored where the anchor still agrees. */
export function readXlsxCommentRanges(worksheet: Element, sheetId: string, threads: readonly WorkbookCommentThread[]): WorkbookCommentThread[] {
  const list = child(worksheet, "extLst");
  const records = list ? children(list).filter(isXlsxCommentRangeExtension) : [];
  if (!records.length) return [...threads];
  const payload = child(records[0]!, "ranges")!;
  if (records.length !== 1 || !hasKnownAttributes(records[0]!, ["uri"]) || !hasKnownAttributes(payload, [])) throw invalidXlsxComment();
  const known = new Map(threads.map(thread => [thread.id, thread]));
  const seen = new Set<string>();
  const valid = new Map<string, WorkbookRange>();
  for (const node of children(payload)) {
    const id = commentUuid(node.getAttribute("id"));
    const reference = node.getAttribute("ref") ?? "";
    const anchor = node.getAttribute("anchor") ?? "";
    if (node.namespaceURI !== namespace || node.localName !== "range" || children(node).length
      || !hasKnownAttributes(node, ["id", "ref", "anchor"]) || !id || seen.has(id) || reference.length > 30 || anchor.length > 12) {
      throw invalidXlsxComment();
    }
    seen.add(id);
    const range = parseWorkbookRange(sheetId, reference);
    const native = parseWorkbookRange(sheetId, anchor);
    if (workbookRangeSize(range) <= 1 || workbookRangeSize(native) !== 1 || !workbookRangesOverlap(range, native)) throw invalidXlsxComment();
    const thread = known.get(id);
    // A different producer may move or delete the native comment while retaining the extension.
    if (thread && commentReference(thread.cell) === formatWorkbookRange(native)) valid.set(id, range);
  }
  return threads.map(thread => {
    const range = valid.get(thread.id);
    return range ? { ...thread, range } : thread;
  });
}

/** @param worksheet - Staged sheet. @param threads - Published native discussions for it. */
export function writeXlsxCommentRanges(worksheet: Element, threads: readonly WorkbookCommentThread[]): void {
  let list = child(worksheet, "extLst");
  const earlier = list && children(list).find(isXlsxCommentRangeExtension);
  if (list && earlier) list.removeChild(earlier);
  const regions = threads.filter(thread => thread.range !== undefined);
  if (!regions.length) {
    if (earlier && list && !children(list).length) worksheet.removeChild(list);
    return;
  }
  const document = worksheet.ownerDocument!;
  if (!list) {
    list = document.createElementNS(spreadNs, "extLst");
    worksheet.appendChild(list);
  }
  const record = document.createElementNS(spreadNs, "ext");
  record.setAttribute("uri", namespace);
  const payload = document.createElementNS(namespace, "qkc:ranges");
  for (const thread of regions) {
    const node = document.createElementNS(namespace, "qkc:range");
    node.setAttribute("id", thread.id);
    node.setAttribute("anchor", formatWorkbookRange(workbookCommentCellRange(thread.cell)));
    node.setAttribute("ref", formatWorkbookRange(thread.range!));
    payload.appendChild(node);
  }
  record.appendChild(payload);
  list.appendChild(record);
}
