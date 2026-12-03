import type { Element } from "@xmldom/xmldom";
import { isWorkbookWorksheetVisible, resolveActiveWorkbookWorksheet, type WorkbookWorksheetIdentity } from "@quirekit/workbook";
import { child, children, parsePart, readIndex, rootOf, spreadNs, writePart } from "../opc/xml";
import { ensurePrimaryWorkbookView } from "../worksheet/view/write";

/** @param workbook - Mutable workbook XML. @param before - Original directory.
 * @param after - Directory indexed by the saved book view. */
export function updateXlsxWorkbookViews(workbook: Element, before: readonly WorkbookWorksheetIdentity[], after: readonly WorkbookWorksheetIdentity[]): void {
  if (after[0] && !isWorkbookWorksheetVisible(after[0])) ensurePrimaryWorkbookView(workbook);
  const views = child(workbook, "bookViews");
  if (!views) return;
  const indices = new Map(after.map(({ id }, index) => [id, index]));
  for (const view of children(views, "workbookView")) {
    for (const attribute of ["activeTab", "firstSheet"]) {
      const previous = readIndex(view, attribute) ?? 0;
      const id = before[previous]?.id;
      const index = (id === undefined ? undefined : indices.get(id)) ?? Math.min(previous, after.length - 1);
      const visible = resolveActiveWorkbookWorksheet(after[index]?.id ?? null, [], after);
      const next = visible === undefined ? undefined : indices.get(visible);
      if (next !== undefined && next !== previous) view.setAttribute(attribute, String(next));
    }
  }
}

/** @param parts - Output archive parts. @param path - Newly hidden worksheet's existing part. */
export function clearXlsxWorksheetTabSelection(parts: Record<string, Uint8Array>, path: string): void {
  const document = parsePart(parts[path], path);
  const views = child(rootOf(document, spreadNs, "worksheet"), "sheetViews");
  if (!views) return;
  const selected = children(views, "sheetView").filter(view => view.hasAttribute("tabSelected"));
  if (!selected.length) return;
  for (const view of selected) view.removeAttribute("tabSelected");
  parts[path] = writePart(document);
}
