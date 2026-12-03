import type { Element } from "@xmldom/xmldom";
import { formatWorkbookColumn, workbookHyperlinkLimit, type WorkbookHyperlink, type WorkbookSheet } from "@quirekit/workbook";
import { editPartRelationships, hyperlinkRelationship } from "../../opc/relationships";
import { child, children, relationshipNs, spreadNs } from "../../opc/xml";
import { encodeXlsxText } from "../text";
import { xlsxTextColumnLinks } from "./model";
import { writeXlsxHyperlinkLocation } from "./location";

const afterHyperlinks = new Set([
  "printOptions", "pageMargins", "pageSetup", "headerFooter", "rowBreaks", "colBreaks", "customProperties", "cellWatches",
  "ignoredErrors", "smartTags", "drawing", "legacyDrawing", "legacyDrawingHF", "picture", "oleObjects", "controls",
  "webPublishItems", "tableParts", "extLst"
]);

/** @param worksheet - Mutable native worksheet. @param path - Its OPC member. @param parts - Staged archive.
 * @param sheet - Committed inputs, rules and explicit links. @param previous - Managed relationships in the source worksheet.
 * @param names - Current sheet names for internal targets. @param namedLocations - Current defined-name link locations. */
export function writeXlsxHyperlinks(worksheet: Element, path: string, parts: Record<string, Uint8Array>, sheet: WorkbookSheet,
  previous: ReadonlySet<string> | undefined, names: ReadonlyMap<string, string>, namedLocations: ReadonlyMap<string, string>): void {
  const original = child(worksheet, "hyperlinks");
  if (original && !previous) return;
  const links = new Map<string, WorkbookHyperlink>((sheet.hyperlinks ?? []).map(({ row, column, hyperlink }) =>
    [formatWorkbookColumn(column) + (row + 1), hyperlink]));
  if (links.size > workbookHyperlinkLimit) throw new Error("工作表的原生超链接超过数量限制。");
  if (links.size < workbookHyperlinkLimit) for (const link of xlsxTextColumnLinks(sheet)) {
    if (!links.has(link.ref)) links.set(link.ref, { target: { kind: "external", href: link.href }, display: link.display });
    if (links.size === workbookHyperlinkLimit) break;
  }
  if (!original && !links.size) return;
  const relationships = editPartRelationships(parts, path);
  for (const id of previous ?? []) relationships.remove(id);
  if (original) worksheet.removeChild(original);
  if (links.size) {
    const document = worksheet.ownerDocument!;
    const group = document.createElementNS(spreadNs, "hyperlinks");
    for (const [ref, { target, display, tooltip }] of links) {
      const node = document.createElementNS(spreadNs, "hyperlink");
      node.setAttribute("ref", ref);
      if (display !== undefined) node.setAttribute("display", encodeXlsxText(display));
      if (tooltip !== undefined) node.setAttribute("tooltip", encodeXlsxText(tooltip));
      if (target.kind === "external") {
        const id = relationships.add(hyperlinkRelationship, target.href, true);
        node.setAttributeNS(relationshipNs, "r:id", id);
      } else node.setAttribute("location", encodeXlsxText(writeXlsxHyperlinkLocation(target, names, namedLocations)));
      group.appendChild(node);
    }
    const successor = children(worksheet).find(node => afterHyperlinks.has(node.localName ?? ""));
    worksheet.insertBefore(group, successor ?? null);
  }
  relationships.write();
}
