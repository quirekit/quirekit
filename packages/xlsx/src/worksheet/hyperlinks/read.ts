import type { Element } from "@xmldom/xmldom";
import { copyWorkbookHyperlink, formatWorkbookRange, normalizeWorkbookHyperlinkHref, parseWorkbookRange, workbookHyperlinkLimit,
  type WorkbookHyperlinkTarget, type WorkbookSheet, type WorkbookStoredHyperlink, type workbookDefinedNameLookup } from "@quirekit/workbook";
import { hyperlinkRelationship, readRelationships, relationshipsPath } from "../../opc/relationships";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import type { PackageRelationship } from "../../opc/types";
import { children, parsePart, relationshipNs, spreadNs } from "../../opc/xml";
import { decodeXlsxText } from "../text";
import { xlsxTextColumnLinks } from "./model";
import { readXlsxHyperlinkLocation } from "./location";
import type { XlsxHyperlinkOwnership } from "./types";

/** @param relation - Native sheet relationship. @param location - Optional bookmark in a web resource.
 * @returns Validated web or mailto destination. */
function externalTarget(relation: PackageRelationship | undefined, location: string): WorkbookHyperlinkTarget | undefined {
  if (!relation || relation.type !== hyperlinkRelationship || relation.path !== null
    || !hasKnownAttributes(relation.element, ["Id", "Type", "Target", "TargetMode"]) || !hasKnownChildren(relation.element, [])) return;
  let href = relation.element.getAttribute("Target") ?? "";
  if (!/^(?:https?:\/\/|mailto:)/iu.test(href)) return;
  if (location) {
    const web = new URL(href);
    if (web.protocol !== "https:" && web.protocol !== "http:") return;
    web.hash = location;
    href = web.href;
  }
  const safe = normalizeWorkbookHyperlinkHref(href);
  return safe && { kind: "external", href: safe } || undefined;
}

/** @param worksheet - Retained native worksheet. @param sheet - Decoded cells and rules. @param path - Worksheet member.
 * @param parts - Original package. @param names - Workbook worksheet names and stable IDs. @param definedNames - Scoped native names.
 * @returns Explicit placements and relationship ownership when every native link is understood. */
export function readXlsxHyperlinks(worksheet: Element, sheet: Pick<WorkbookSheet, "id" | "cells" | "validations">, path: string,
  parts: Readonly<Record<string, Uint8Array>>, names: ReadonlyMap<string, string>,
  definedNames: ReturnType<typeof workbookDefinedNameLookup>): XlsxHyperlinkOwnership | undefined {
  const groups = children(worksheet, "hyperlinks"), group = groups[0];
  if (!group || group.namespaceURI !== spreadNs || groups.length !== 1 || !hasKnownAttributes(group, [])) return;
  const owner = relationshipsPath(path);
  const entries = children(group);
  if (entries.length > workbookHyperlinkLimit) return;
  try {
    const relationships = parts[owner] ? readRelationships(parsePart(parts[owner], owner), path) : new Map<string, PackageRelationship>();
    const expected = new Map(xlsxTextColumnLinks(sheet).map(link => [link.ref, link]));
    const ids = new Set<string>(), used = new Set<string>();
    const hyperlinks: WorkbookStoredHyperlink[] = [];
    for (const entry of entries) {
      if (entry.namespaceURI !== spreadNs || entry.localName !== "hyperlink" || !hasKnownChildren(entry, [])
        || !hasKnownAttributes(entry, ["ref", "display", "location", "tooltip"], true)) return;
      const range = parseWorkbookRange(sheet.id, entry.getAttribute("ref") ?? "");
      if (range.startRow !== range.endRow || range.startColumn !== range.endColumn) return;
      const ref = formatWorkbookRange(range);
      if (used.has(ref)) return;
      const id = entry.getAttributeNS(relationshipNs, "id");
      const location = decodeXlsxText(entry.getAttribute("location") ?? "");
      const target = id ? externalTarget(relationships.get(id), location) : readXlsxHyperlinkLocation(location, sheet.id, names, definedNames);
      if (!target) return;
      const display = entry.hasAttribute("display") ? decodeXlsxText(entry.getAttribute("display") ?? "") : undefined;
      const tooltip = entry.hasAttribute("tooltip") ? decodeXlsxText(entry.getAttribute("tooltip") ?? "") : undefined;
      const derived = expected.get(ref);
      // Native text columns declare the echoed label. An explicit link without it keeps independent ownership.
      if (target.kind !== "external" || !derived || target.href !== derived.href || display !== derived.display || tooltip !== undefined || location) {
        hyperlinks.push({ row: range.startRow, column: range.startColumn, hyperlink: copyWorkbookHyperlink({ target, display, tooltip }) });
      }
      used.add(ref);
      if (id) ids.add(id);
    }
    hyperlinks.sort((a, b) => a.row - b.row || a.column - b.column);
    return { ids, hyperlinks };
  } catch { /* Opaque source records retain their original worksheet and relationships. */ }
}
