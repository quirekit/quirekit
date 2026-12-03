import type { Element } from "@xmldom/xmldom";
import { formatWorkbookColumn, maximumWorkbookSortKeys, parseWorkbookColumn, workbookFilterSortBody,
  type WorkbookNamedViewSort, type WorkbookRange } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../../opc/shape";
import { child, children, readIndex } from "../../../opc/xml";
import { readXlsxDifferential, writeXlsxDifferential } from "../../../styles/differential";
import type { XlsxFilterReadContext } from "../../filters/types";
import { readXlsxSortCondition, readXlsxSortSettings } from "../../sort/read";
import { writeXlsxSortCondition } from "../../sort/write";
import type { XlsxNamedViewFilterOwner } from "./types";
import { appendXlsxNamedViewElement, readXlsxNamedViewColumn, unsupportedXlsxNamedView, xlsxNamedViewNs } from "./xml";

/** @param node - Native ordered sort rules. @param owner - Reconciled AutoFilter including the heading.
 * @param context - Source differential colors. @returns The independent row order, when rules are present. */
export function readXlsxNamedViewSort(node: Element, owner: XlsxNamedViewFilterOwner, context: XlsxFilterReadContext): WorkbookNamedViewSort | undefined {
  const settings = readXlsxSortSettings(node);
  const records = children(node);
  if (!settings || !hasKnownAttributes(node, ["caseSensitive", "sortMethod"]) || records.length > maximumWorkbookSortKeys
    || records.some(record => record.namespaceURI !== xlsxNamedViewNs || record.localName !== "sortRule")) throw unsupportedXlsxNamedView();
  const keys = records.flatMap(record => {
    const entries = children(record);
    const condition = child(record, "sortCondition");
    const dxf = child(record, "dxf");
    if (!hasKnownAttributes(record, ["colId", "id"]) || !hasKnownChildren(record, ["dxf", "sortCondition"], xlsxNamedViewNs)
      || entries.length !== Number(Boolean(condition)) + Number(Boolean(dxf))) throw unsupportedXlsxNamedView();
    const column = owner.range.startColumn + readXlsxNamedViewColumn(record, owner);
    if (!condition && !dxf) return [];
    if (!condition || Boolean(dxf) !== condition.hasAttribute("dxfId")) throw unsupportedXlsxNamedView();
    const style = dxf && readXlsxDifferential(dxf, context.resolveColor, xlsxNamedViewNs);
    if (dxf && (!style || readIndex(condition, "dxfId") === undefined)) throw unsupportedXlsxNamedView();
    const native = condition.cloneNode(true) as Element;
    if (dxf) native.setAttribute("dxfId", "0");
    // Reconciliation resolves the column before reading its key. A stored lane can precede a table resize or move.
    const key = readXlsxSortCondition(native, owner.range, false, style ? [style] : [], undefined, column);
    if (!key) throw unsupportedXlsxNamedView();
    return [{ column: formatWorkbookColumn(key.index), ...key.order }];
  });
  if (keys.length) return { ...settings, keys };
}

/** @param owner - Named filter scope. @param range - Its current filter area. @param sort - Sort criteria to write. */
export function writeXlsxNamedViewSort(owner: Element, range: WorkbookRange, sort: WorkbookNamedViewSort): void {
  const rules = appendXlsxNamedViewElement(owner, "sortRules");
  if (sort.caseSensitive) rules.setAttribute("caseSensitive", "1");
  if (sort.sortMethod) rules.setAttribute("sortMethod", sort.sortMethod);
  for (const key of sort.keys) {
    const rule = appendXlsxNamedViewElement(rules, "sortRule");
    rule.setAttribute("colId", String(parseWorkbookColumn(key.column) - range.startColumn));
    const condition = appendXlsxNamedViewElement(rule, "sortCondition");
    writeXlsxSortCondition(condition, workbookFilterSortBody(range) ?? range, key, style => {
      const document = rule.ownerDocument!;
      const dxf = writeXlsxDifferential(document, style, document.createElementNS(xlsxNamedViewNs, "xnsv:dxf"));
      rule.insertBefore(dxf, condition);
      return 0;
    });
  }
}
