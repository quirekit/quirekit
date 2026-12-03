import type { Element } from "@xmldom/xmldom";
import { isWorkbookTableAggregation, workbookTableTotalInput, type WorkbookCell, type WorkbookStructuredTable, type WorkbookTableTotal } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../opc/shape";
import { child, children, spreadNs } from "../opc/xml";
import { decodeXlsxText, encodeXlsxText } from "../worksheet/text";

/** @param column - Native column element. @param index - Column coordinate.
 * @returns Parsed configuration, null for a blank total, or undefined for an unsupported part. */
function readTotal(column: Element, index: number): WorkbookTableTotal | null | undefined {
  const kind = column.getAttribute("totalsRowFunction") ?? "none";
  const text = column.getAttribute("totalsRowLabel");
  const formula = child(column, "totalsRowFormula");
  if (kind === "custom") {
    if (!formula || formula.namespaceURI !== spreadNs || !hasKnownAttributes(formula, []) || !hasKnownChildren(formula, [])) return;
    const expression = (formula.textContent ?? "").trim();
    if (!expression || expression.length >= 8192) return;
    return { column: index, input: { kind: "formula", formula: expression.startsWith("=") ? expression : "=" + expression } };
  }
  if (formula) return;
  if (isWorkbookTableAggregation(kind)) return { column: index, input: { kind: "aggregate", aggregation: kind } };
  if (kind !== "none") return;
  if (text === null) return null;
  const label = decodeXlsxText(text);
  if (label.length > 32767) return;
  return { column: index, input: { kind: "label", text: label } };
}

/** @param fields - TableColumns element. @param first - First physical table column.
 * @returns Decoded native settings, or undefined when the definitions need original-file preservation. */
export function readXlsxTableTotals(fields: Element, first: number): WorkbookTableTotal[] | undefined {
  const result: WorkbookTableTotal[] = [];
  for (const [offset, column] of children(fields, "tableColumn").entries()) {
    const total = readTotal(column, first + offset);
    if (total === undefined) return;
    if (total) result.push(total);
  }
  return result;
}

/** @param table - Table layout at one revision. @param cells - Sparse cell inputs across its visible totals row.
 * @returns Native total labels and functions at that revision. */
export function xlsxTableTotals(table: WorkbookStructuredTable, cells: ReadonlyMap<number, WorkbookCell> | undefined): readonly WorkbookTableTotal[] {
  if (!table.totals) return table.hiddenTotals ?? [];
  if (!cells) return [];
  const { startColumn, endColumn } = table.range;
  return Array.from({ length: endColumn - startColumn + 1 }, (_, offset) => {
    const column = startColumn + offset;
    const input = workbookTableTotalInput(table, column, cells.get(column) ?? null);
    return input ? [{ column, input }] : [];
  }).flat();
}

/** @param root - SpreadsheetML table part. @param table - Current table geometry.
 * @param totals - Current or remembered column configuration. */
export function writeXlsxTableTotals(root: Element, table: WorkbookStructuredTable, totals: readonly WorkbookTableTotal[]): void {
  if (table.totals) root.setAttribute("totalsRowCount", "1");
  else root.removeAttribute("totalsRowCount");
  root.setAttribute("totalsRowShown", table.totals || totals.length ? "1" : "0");
  const settings = new Map(totals.map(entry => [entry.column, entry.input]));
  const fields = child(root, "tableColumns")!;
  for (const [offset, column] of children(fields, "tableColumn").entries()) {
    const before = child(column, "totalsRowFormula");
    if (before) column.removeChild(before);
    column.removeAttribute("totalsRowFunction");
    column.removeAttribute("totalsRowLabel");
    const input = settings.get(table.range.startColumn + offset);
    if (!input) continue;
    if (input.kind === "aggregate") column.setAttribute("totalsRowFunction", input.aggregation);
    else if (input.kind === "label") {
      column.setAttribute("totalsRowFunction", "none");
      column.setAttribute("totalsRowLabel", encodeXlsxText(input.text));
    } else {
      column.setAttribute("totalsRowFunction", "custom");
      const formula = root.ownerDocument!.createElementNS(spreadNs, "totalsRowFormula");
      formula.appendChild(root.ownerDocument!.createTextNode(input.formula.slice(1)));
      column.appendChild(formula);
    }
  }
}
