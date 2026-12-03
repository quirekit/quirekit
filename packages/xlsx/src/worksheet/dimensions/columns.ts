import type { Element } from "@xmldom/xmldom";
import { workbookColumns } from "@quirekit/workbook";
import type { XlsxColumnLayoutSpan } from "../outline/types";
import { child, children, readIndex, spreadNs } from "../../opc/xml";

/** @param spans - Sorted authored intervals. @param first - First candidate column.
 * @returns Index of the first interval whose end reaches the current source record. */
function findOverlap(spans: readonly XlsxColumnLayoutSpan[], first: number): number {
  let low = 0, high = spans.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (spans[middle]!.last < first) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** @param record - Native column record. @param first - First column. @param last - Last column.
 * @param patch - Authored dimensions for this particular part of the original range.
 * @returns Detached record preserving all other attributes. */
function writeSegment(record: Element, first: number, last: number, patch?: XlsxColumnLayoutSpan): Element {
  const next = record.cloneNode(true) as Element;
  next.setAttribute("min", String(first + 1));
  next.setAttribute("max", String(last + 1));
  if (patch?.size !== undefined) {
    next.setAttribute("width", String(patch.size));
    next.setAttribute("customWidth", "1");
    next.removeAttribute("bestFit");
  }
  if (patch?.hidden === true) next.setAttribute("hidden", "1");
  else if (patch?.hidden === false) next.removeAttribute("hidden");
  if (patch?.outlineLevel !== undefined) {
    if (patch.outlineLevel) next.setAttribute("outlineLevel", String(patch.outlineLevel));
    else next.removeAttribute("outlineLevel");
  }
  if (patch?.collapsed === true) next.setAttribute("collapsed", "1");
  else if (patch?.collapsed === false) next.removeAttribute("collapsed");
  return next;
}

/** @param root - Worksheet after its positional edits. @param spans - Authored column overrides at the final coordinates. */
export function writeXlsxColumnDimensions(root: Element, spans: readonly XlsxColumnLayoutSpan[]): void {
  if (!spans.length) return;
  const doc = root.ownerDocument!;
  const original = child(root, "cols");
  const cols = original ?? doc.createElementNS(spreadNs, "cols");
  if (!original) root.insertBefore(cols, child(root, "sheetData") ?? null);
  const covered = new Uint8Array(workbookColumns);

  // Split the records that overlap an edit, cloning the source's style, outline, and other retained attributes.
  for (const record of children(cols, "col")) {
    const min = readIndex(record, "min"), max = readIndex(record, "max");
    if (!min || !max || max < min || max > workbookColumns) continue;
    const first = min - 1, last = max - 1;
    covered.fill(1, first, last + 1);
    const index = findOverlap(spans, first);
    if (!spans[index] || spans[index]!.first > last) continue;
    let cursor = first;
    for (let i = index; i < spans.length && spans[i]!.first <= last; i++) {
      const span = spans[i]!;
      const start = Math.max(cursor, span.first), end = Math.min(last, span.last);
      if (cursor < start) cols.insertBefore(writeSegment(record, cursor, start - 1), record);
      cols.insertBefore(writeSegment(record, start, end, span), record);
      cursor = end + 1;
    }
    if (cursor <= last) cols.insertBefore(writeSegment(record, cursor, last), record);
    cols.removeChild(record);
  }

  // Fill uncovered coordinates in order without disturbing any overlapping records the producer retained.
  const ordered = children(cols, "col");
  const blank = doc.createElementNS(spreadNs, "col");
  let insertion = 0;
  for (const span of spans) {
    if (span.size === undefined && !span.hidden && !span.outlineLevel && !span.collapsed) continue;
    let first = span.first;
    while (first <= span.last) {
      if (covered[first]) { first++; continue; }
      let last = first;
      while (last < span.last && !covered[last + 1]) last++;
      while (insertion < ordered.length && (readIndex(ordered[insertion], "min") ?? 0) <= first + 1) insertion++;
      cols.insertBefore(writeSegment(blank, first, last, span), ordered[insertion] ?? null);
      first = last + 1;
    }
  }
  if (!children(cols, "col").length) root.removeChild(cols);
}
