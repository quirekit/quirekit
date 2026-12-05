import type { Element } from "@xmldom/xmldom";
import type { WorkbookCalculatedTableColumn, WorkbookStructuredTable } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../opc/shape";
import { child, children, spreadNs } from "../opc/xml";
import { prefixXlsxFormulaFunctions } from "../worksheet/formula/prefix";

/** @param fields - Ordered native column definitions. @param startColumn - Worksheet index of the first column.
 * @returns Known scalar templates, or undefined if editing could lose a native definition. */
export function readXlsxCalculatedColumns(fields: Element, startColumn: number): readonly WorkbookCalculatedTableColumn[] | undefined {
  const result: WorkbookCalculatedTableColumn[] = [];
  for (const [offset, field] of children(fields, "tableColumn").entries()) {
    const nodes = children(field, "calculatedColumnFormula");
    const node = nodes[0];
    if (!node) continue;
    if (nodes.length !== 1 || node.namespaceURI !== spreadNs || !hasKnownAttributes(node, ["array"]) || !hasKnownChildren(node, [])
      || node.hasAttribute("array") && !["0", "false"].includes(node.getAttribute("array") ?? "")) return;
    const value = node.textContent?.trim();
    if (!value) return;
    const formula = value.startsWith("=") ? value : `=${value}`;
    if (formula.length < 2 || formula.length > 8192) return;
    result.push({ column: startColumn + offset, formula });
  }
  return result;
}

/** @param fields - Native column nodes already matched by worksheet column. @param table - Current declaration.
 * @param before - Previous declaration when the source part already existed. */
export function writeXlsxCalculatedColumns(fields: Element, table: WorkbookStructuredTable, before?: WorkbookStructuredTable): void {
  if (!table.calculatedColumns?.length && !before?.calculatedColumns?.length) return;
  const original = new Map(before?.calculatedColumns?.map(({ column, formula }) => [column, formula]));
  const updated = new Map(table.calculatedColumns?.map(({ column, formula }) => [column, formula]));
  for (const [offset, field] of children(fields, "tableColumn").entries()) {
    const column = table.range.startColumn + offset;
    const formula = updated.get(column);
    if (original.get(column) === formula) continue;
    const node = child(field, "calculatedColumnFormula");
    if (formula === undefined) {
      if (node) field.removeChild(node);
      continue;
    }
    const entry = node ?? field.ownerDocument!.createElementNS(spreadNs, "calculatedColumnFormula");
    entry.textContent = prefixXlsxFormulaFunctions(formula.slice(1));
    if (!node) field.insertBefore(entry, child(field, "totalsRowFormula") ?? null);
  }
}
