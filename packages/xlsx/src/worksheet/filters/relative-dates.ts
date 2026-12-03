import type { Document, Element } from "@xmldom/xmldom";
import { isWorkbookDateFilterWindow, isWorkbookRelativeDatePreset, workbookDateSerial, type WorkbookDateFilterWindow,
  type WorkbookFilterColumn, type WorkbookRelativeDateFilterRule } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { spreadNs } from "../../opc/xml";

/** @param value - Native numerical boundary. @returns Its numeric value or NaN for malformed input. */
function readSerial(value: string | null): number {
  const text = value?.trim() ?? "";
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/iu.test(text) ? Number(text) : NaN;
}

/** @param value - Native ISO midnight. @param dateSystem - Workbook epoch.
 * @returns Its calendar day serial or NaN when it cannot be represented. */
function readIsoSerial(value: string | null, dateSystem: "1900" | "1904"): number {
  const parts = /^(\d{4})-(\d{2})-(\d{2})T00:00:00(?:\.0+)?(?:Z|[+-]00:00)?$/u.exec(value?.trim() ?? "");
  return parts ? workbookDateSerial(Number(parts[1]), Number(parts[2]), Number(parts[3]), dateSystem) : NaN;
}

/** @param column - Physical column. @param node - Standard dynamicFilter element. @param dateSystem - Workbook epoch.
 * @returns A date preset and its last applied bounds when recoverable from native XML. */
export function readXlsxRelativeDateFilter(column: number, node: Element, dateSystem: "1900" | "1904"): WorkbookFilterColumn | undefined {
  const preset = node.getAttribute("type");
  if (node.namespaceURI !== spreadNs || !isWorkbookRelativeDatePreset(preset)
    || !hasKnownAttributes(node, ["type", "val", "maxVal", "valIso", "maxValIso"]) || !hasKnownChildren(node, [])) return;

  const serials = node.hasAttribute("val") || node.hasAttribute("maxVal")
    ? { start: readSerial(node.getAttribute("val")), end: readSerial(node.getAttribute("maxVal")) } : undefined;
  const iso = node.hasAttribute("valIso") || node.hasAttribute("maxValIso")
    ? { start: readIsoSerial(node.getAttribute("valIso"), dateSystem), end: readIsoSerial(node.getAttribute("maxValIso"), dateSystem) } : undefined;
  if (serials && !isWorkbookDateFilterWindow(serials, dateSystem) || iso && !isWorkbookDateFilterWindow(iso, dateSystem)
    || serials && iso && (serials.start !== iso.start || serials.end !== iso.end)) return;
  const dateWindow = serials ?? iso;
  return { column, rule: { kind: "relativeDate", preset }, ...(dateWindow && { dateWindow }) };
}

/** @param document - Owner worksheet or table. @param rule - Date condition. @param window - Retained applied bounds.
 * @returns A native dynamicFilter element. */
export function writeXlsxRelativeDateFilter(document: Document, rule: WorkbookRelativeDateFilterRule, window?: WorkbookDateFilterWindow): Element {
  const node = document.createElementNS(spreadNs, "dynamicFilter");
  node.setAttribute("type", rule.preset);
  if (window) {
    node.setAttribute("val", String(window.start));
    node.setAttribute("maxVal", String(window.end));
  }
  return node;
}
