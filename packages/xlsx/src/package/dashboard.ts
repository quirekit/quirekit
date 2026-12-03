import type { Element } from "@xmldom/xmldom";
import { copyWorkbookDashboard, sameWorkbookDashboard, type WorkbookDashboard, type WorkbookWorksheetIdentity } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../opc/shape";
import { child, children, relationshipNs, spreadNs } from "../opc/xml";

const namespace = "urn:quirekit:spreadsheet:dashboard:1";

/** @param entry - Workbook extension. @returns Whether it belongs to the versioned dashboard codec. */
export function isXlsxDashboardExtension(entry: Element): boolean {
  const body = child(entry, "dashboards");
  return entry.namespaceURI === spreadNs && entry.localName === "ext" && entry.getAttribute("uri") === namespace
    && hasKnownAttributes(entry, ["uri"]) && hasKnownChildren(entry, ["dashboards"], namespace)
    && Boolean(body && hasKnownAttributes(body, []) && !children(body).length);
}

/** @param workbook - Native workbook properties. @param directory - Resolved native sheet IDs.
 * @returns Validated boards or null if the original metadata must be retained untouched. */
export function readXlsxDashboards(workbook: Element, directory: readonly WorkbookWorksheetIdentity[]): ReadonlyMap<string, WorkbookDashboard> | null {
  const extensions = child(workbook, "extLst");
  const entries = extensions ? children(extensions).filter(isXlsxDashboardExtension) : [];
  const result = new Map<string, WorkbookDashboard>();
  if (!entries.length) return result;
  try {
    if (entries.length !== 1) return null;
    const records: { sheetId: string; dashboard: WorkbookDashboard }[] = JSON.parse(child(entries[0]!, "dashboards")?.textContent ?? "");
    if (!Array.isArray(records) || records.length > directory.length || records.some(entry => !entry || typeof entry.sheetId !== "string")) return null;
    const owners = new Set(records.map(record => record.sheetId));
    if (owners.size !== records.length) return null;
    const ordinarySheets = directory.filter(sheet => !owners.has(sheet.id));
    const sheetIds = new Set(directory.map(sheet => sheet.id));
    for (const { sheetId, dashboard } of records) {
      if (!sheetIds.has(sheetId)) continue;
      const components = dashboard.components.map(component => component.kind !== "text" && component.source
        && !sheetIds.has(component.source.sheetId) ? { ...component, source: null } : component);
      result.set(sheetId, copyWorkbookDashboard({ ...dashboard, components }, ordinarySheets, sheetId));
    }
    return result;
  } catch { return null; }
}

/** @param before - File checkpoint. @param after - Proposed snapshot. @returns Whether the same boards can be preserved verbatim. */
export function sameXlsxDashboards(before: readonly WorkbookWorksheetIdentity[] = [], after: readonly WorkbookWorksheetIdentity[]): boolean {
  const previous = new Map(before.filter(sheet => sheet.dashboard).map(sheet => [sheet.id, sheet.dashboard!]));
  const next = after.filter(sheet => sheet.dashboard);
  return previous.size === next.length && next.every(sheet => sameWorkbookDashboard(previous.get(sheet.id), sheet.dashboard));
}

/** @param workbook - Staged native workbook directory. @param worksheets - Worksheet identities in file order. */
export function writeXlsxDashboards(workbook: Element, worksheets: readonly WorkbookWorksheetIdentity[]): void {
  let list = child(workbook, "extLst");
  if (list) for (const entry of children(list).filter(isXlsxDashboardExtension)) list.removeChild(entry);
  const owners = worksheets.filter(sheet => sheet.dashboard);
  if (!owners.length) {
    if (list && !children(list).length) workbook.removeChild(list);
    return;
  }
  // Preserve links across renames and native directory allocation by storing file IDs,
  // which QuireKit resolves back to its source identities when opening a saved file.
  const sheets = children(child(workbook, "sheets")!, "sheet");
  const native = new Map(worksheets.map(({ id }, index) => {
    const sheet = sheets[index]!;
    return [id, sheet.getAttribute("sheetId") || sheet.getAttributeNS(relationshipNs, "id")!];
  }));
  const data = owners.map(sheet => ({
    sheetId: native.get(sheet.id),
    dashboard: { ...sheet.dashboard!, components: sheet.dashboard!.components.map(component => {
      if (component.kind === "text" || !component.source) return component;
      const sheetId = native.get(component.source.sheetId);
      if (!sheetId) throw new Error("仪表盘的数据源不在当前工作簿中。");
      return { ...component, source: { ...component.source, sheetId } };
    }) }
  }));
  const document = workbook.ownerDocument!;
  if (!list) {
    list = document.createElementNS(spreadNs, "extLst");
    workbook.appendChild(list);
  }
  const entry = document.createElementNS(spreadNs, "ext");
  entry.setAttribute("uri", namespace);
  const body = document.createElementNS(namespace, "qkd:dashboards");
  body.appendChild(document.createTextNode(JSON.stringify(data)));
  entry.appendChild(body);
  list.appendChild(entry);
}
