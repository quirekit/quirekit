import type { Element } from "@xmldom/xmldom";
import { copyWorkbookReconciliationRule, sameWorkbookReconciliationRule, type WorkbookReconciliationRule, type WorkbookWorksheetIdentity } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, relationshipNs, spreadNs } from "../../opc/xml";

const namespace = "urn:quirekit:spreadsheet:reconciliation-rules:1";

/** @param entry - Native workbook extension. @returns Whether this codec owns the shape and version. */
export function isXlsxReconciliationRuleExtension(entry: Element): boolean {
  const body = child(entry, "rules");
  return entry.namespaceURI === spreadNs && entry.localName === "ext" && entry.getAttribute("uri") === namespace
    && hasKnownAttributes(entry, ["uri"]) && hasKnownChildren(entry, ["rules"], namespace)
    && Boolean(body && hasKnownAttributes(body, []) && !children(body).length);
}

/** @param workbook - Workbook XML and its extension list. @param sheets - Resolved file directory.
 * @returns Valid rules owned by a worksheet that is still in the file. */
export function readXlsxReconciliationRules(workbook: Element, sheets: readonly WorkbookWorksheetIdentity[]): ReadonlyMap<string, WorkbookReconciliationRule> {
  const list = child(workbook, "extLst");
  const extensions = list ? children(list).filter(isXlsxReconciliationRuleExtension) : [];
  const rules = new Map<string, WorkbookReconciliationRule>();
  if (extensions.length !== 1) return rules;
  const directory = new Set(sheets.map(({ id }) => id));
  try {
    const decoded: unknown = JSON.parse(child(extensions[0]!, "rules")!.textContent ?? "");
    if (!Array.isArray(decoded) || decoded.length > directory.size) return rules;
    const seen = new Set<string>();
    for (const record of decoded) {
      if (!record || typeof record.sheetId !== "string" || !directory.has(record.sheetId)) continue;
      if (seen.has(record.sheetId)) return new Map();
      seen.add(record.sheetId);
      try { rules.set(record.sheetId, copyWorkbookReconciliationRule(record.rule)); }
      catch { /* The report remains readable when its optional saved rule is invalid. */ }
    }
  } catch { return new Map(); }
  return rules;
}

/** @param before - File checkpoint. @param after - Current directory. @returns Whether the same reports carry the same rules. */
export function sameXlsxReconciliationRules(before: readonly WorkbookWorksheetIdentity[] = [], after: readonly WorkbookWorksheetIdentity[]): boolean {
  const previous = new Map(before.filter(sheet => sheet.reconciliationRule).map(sheet => [sheet.id, sheet.reconciliationRule]));
  const active = after.filter(sheet => sheet.reconciliationRule);
  return previous.size === active.length && active.every(sheet => sameWorkbookReconciliationRule(previous.get(sheet.id), sheet.reconciliationRule));
}

/** @param workbook - Staged workbook XML. @param directory - Worksheet identities in final file order. */
export function writeXlsxReconciliationRules(workbook: Element, directory: readonly WorkbookWorksheetIdentity[]): void {
  let list = child(workbook, "extLst");
  if (list) for (const entry of children(list).filter(isXlsxReconciliationRuleExtension)) list.removeChild(entry);
  const sheets = children(child(workbook, "sheets")!, "sheet");
  const records = directory.flatMap(({ reconciliationRule }, index) => {
    if (!reconciliationRule) return [];
    const sheet = sheets[index]!;
    return [{ sheetId: sheet.getAttribute("sheetId") || sheet.getAttributeNS(relationshipNs, "id"), rule: reconciliationRule }];
  });
  if (!records.length) {
    if (list && !children(list).length) workbook.removeChild(list);
    return;
  }
  const document = workbook.ownerDocument!;
  if (!list) {
    list = document.createElementNS(spreadNs, "extLst");
    workbook.appendChild(list);
  }
  const entry = document.createElementNS(spreadNs, "ext");
  entry.setAttribute("uri", namespace);
  const body = document.createElementNS(namespace, "qkr:rules");
  body.appendChild(document.createTextNode(JSON.stringify(records)));
  entry.appendChild(body);
  list.appendChild(entry);
}
