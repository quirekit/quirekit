import type { Element } from "@xmldom/xmldom";
import { sameWorkbookAutoFilter, workbookStructuredTableFilterRange, type WorkbookStructuredTable } from "@quirekit/workbook";
import { preserveXlsxFilterUid } from "../opc/revision";
import { child, children, readIndex, spreadNs } from "../opc/xml";
import type { XlsxDifferentialStyle } from "../styles/types";
import { makeXlsxAutoFilter } from "../worksheet/filters/write";

/** @param root - Native table part. @param next - Current table layout. @param following - Next child in the schema sequence.
 * @param addStyle - Registers filter colors. @param before - Preserved table definition, when imported.
 * @returns Whether the filter owner was replaced or removed. */
export function writeXlsxTableFilter(root: Element, next: WorkbookStructuredTable, following: Element, addStyle: (style: XlsxDifferentialStyle) => number,
  before?: WorkbookStructuredTable): boolean {
  const previous = child(root, "autoFilter");
  if (!next.showFilter) {
    if (previous) root.removeChild(previous);
    return Boolean(previous);
  }
  const range = workbookStructuredTableFilterRange(next);
  const criteria = { range, columns: next.filter?.columns ?? [], hiddenRows: [] };
  if (before && previous && sameWorkbookAutoFilter(criteria, {
    range: workbookStructuredTableFilterRange(before), columns: before.filter?.columns ?? [], hiddenRows: []
  })) return false;

  const document = root.ownerDocument!;
  const filter = makeXlsxAutoFilter(document, criteria, addStyle);
  preserveXlsxFilterUid(previous, filter);
  const indexed = new Map(children(filter, "filterColumn").map(node => [readIndex(node, "colId")!, node]));
  if (previous && before) for (const entry of children(previous, "filterColumn")) {
    const column = before.range.startColumn + readIndex(entry, "colId")! - range.startColumn;
    if (column < 0 || column > range.endColumn - range.startColumn) continue;
    const attrs = ["hiddenButton", "showButton"].filter(name => entry.hasAttribute(name));
    if (!attrs.length) continue;
    const target = indexed.get(column) ?? document.createElementNS(spreadNs, "filterColumn");
    target.setAttribute("colId", String(column));
    for (const name of attrs) target.setAttribute(name, entry.getAttribute(name)!);
    indexed.set(column, target);
  }
  for (const [, node] of [...indexed].sort(([left], [right]) => left - right)) filter.appendChild(node);
  if (previous) root.removeChild(previous);
  root.insertBefore(filter, following);
  return true;
}
