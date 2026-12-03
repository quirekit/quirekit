import type { Element } from "@xmldom/xmldom";
import { strToU8 } from "fflate";
import { copyWorkbookExternalLinks, formatWorkbookColumn, sameWorkbookExternalLink, type WorkbookExternalLink } from "@quirekit/workbook";
import { verifyXlsxPartOwnership } from "../opc/ownership";
import { editPartRelationships, relationshipsPath } from "../opc/relationships";
import { child, children, contentTypeNs, parsePart, relationshipNs, rootOf, spreadNs, writePart } from "../opc/xml";
import type { XlsxPackage } from "../package/types";
import { encodeXlsxText, insertXlsxText } from "../worksheet/text";

const externalLinkType = "application/vnd.openxmlformats-officedocument.spreadsheetml.externalLink+xml";

/** @param link - Published directory and sparse values. @param targetId - Its external relationship. @returns Native link cache part. */
function writeCache(link: WorkbookExternalLink, targetId: string): Uint8Array {
  const document = parsePart(strToU8(`<externalLink xmlns="${spreadNs}" xmlns:r="${relationshipNs}"/>`), "externalLink");
  const root = rootOf(document, spreadNs, "externalLink");
  const book = document.createElementNS(spreadNs, "externalBook");
  book.setAttributeNS(relationshipNs, "r:id", targetId);
  root.appendChild(book);
  const names = document.createElementNS(spreadNs, "sheetNames");
  const data = document.createElementNS(spreadNs, "sheetDataSet");
  book.appendChild(names);
  book.appendChild(data);
  for (const [index, sheet] of link.sheets.entries()) {
    const name = document.createElementNS(spreadNs, "sheetName");
    name.setAttribute("val", sheet.name);
    names.appendChild(name);
    if (!sheet.cells.length) continue;
    const container = document.createElementNS(spreadNs, "sheetData");
    container.setAttribute("sheetId", String(index));
    data.appendChild(container);
    let currentRow: Element | undefined;
    let previous = -1;
    for (const { row, column, result } of [...sheet.cells].sort((a, b) => a.row - b.row || a.column - b.column)) {
      if (row !== previous || !currentRow) {
        currentRow = document.createElementNS(spreadNs, "row");
        currentRow.setAttribute("r", String(row + 1));
        container.appendChild(currentRow);
        previous = row;
      }
      const cell = document.createElementNS(spreadNs, "cell");
      cell.setAttribute("r", formatWorkbookColumn(column) + String(row + 1));
      currentRow.appendChild(cell);
      if (result.status === "error") {
        cell.setAttribute("t", "e");
        insertXlsxText(document, cell, "v", result.code);
      } else if (result.value !== null) {
        const { value } = result;
        cell.setAttribute("t", typeof value === "string" ? "str" : typeof value === "boolean" ? "b" : "n");
        insertXlsxText(document, cell, "v", typeof value === "string" ? encodeXlsxText(value) : typeof value === "boolean" ? String(Number(value)) : String(value));
      }
    }
  }
  return writePart(document);
}

/** @param source - Original workbook and native directory. @param parts - Staged package. @param workbook - Staged workbook XML.
 * @param directory - Source bindings in stable formula order. */
export function writeXlsxExternalLinks(source: XlsxPackage, parts: Record<string, Uint8Array>, workbook: Element,
  directory: readonly WorkbookExternalLink[] = []): void {
  const links = copyWorkbookExternalLinks(directory);
  const original = source.baseline?.externalLinks ?? [];
  const modified = (source.externalLinkParts ?? []).filter((_, index) => !sameWorkbookExternalLink(original[index], links[index]));
  if (modified.length) verifyXlsxPartOwnership(source.parts,
    new Map(modified.map(({ path }) => [path, new Set([source.workbookPath])])), new Map(modified.map(({ path }) => [path, externalLinkType])));

  const document = workbook.ownerDocument!;
  const existing = child(workbook, "externalReferences");
  const references = existing ?? document.createElementNS(spreadNs, "externalReferences");
  const entries = children(references);
  const relationships = editPartRelationships(parts, source.workbookPath);
  const manifest = parsePart(parts["[Content_Types].xml"], "[Content_Types].xml");
  const types = rootOf(manifest, contentTypeNs, "Types");
  const prefix = source.workbookPath.slice(0, source.workbookPath.lastIndexOf("/") + 1);
  const occupied = new Set(Object.keys(parts).map(path => path.toLowerCase()));

  // Keep existing ordinals and unrelated parts. New sources get fresh IDs and paths in this archive.
  for (const [index, link] of links.entries()) {
    const previous = source.externalLinkParts?.[index];
    if (previous && sameWorkbookExternalLink(original[index], link)) continue;
    if ((!previous || original[index]?.name !== link.name) && !link.localFile) {
      throw new Error("保存跨工作簿引用需要原始来源关系或已选择的本地 XLSX 文件。");
    }
    let relative = `externalLinks/externalLink${link.slot}.xml`;
    for (let serial = links.length + 1; !previous && (occupied.has((prefix + relative).toLowerCase())
      || occupied.has(relationshipsPath(prefix + relative).toLowerCase())); serial++) relative = `externalLinks/externalLink${serial}.xml`;
    const path = previous?.path ?? prefix + relative;
    const target = editPartRelationships(parts, path);
    const file = link.localFile ? encodeURIComponent(link.name) : undefined;
    const targetId = previous?.targetId ?? target.add(relationshipNs + "/externalLinkPath", file!, true);
    if (file && previous) target.entries.get(targetId)?.element.setAttribute("Target", file);
    if (file || !previous) target.write();
    parts[path] = writeCache(link, targetId);
    if (previous) continue;
    occupied.add(path.toLowerCase());
    const entry = document.createElementNS(spreadNs, "externalReference");
    entry.setAttributeNS(relationshipNs, "r:id", relationships.add(relationshipNs + "/externalLink", relative));
    references.appendChild(entry);
    const override = manifest.createElementNS(contentTypeNs, "Override");
    override.setAttribute("PartName", "/" + path);
    override.setAttribute("ContentType", externalLinkType);
    types.appendChild(override);
  }
  for (const prior of source.externalLinkParts?.slice(links.length) ?? []) {
    delete parts[prior.path];
    delete parts[relationshipsPath(prior.path)];
    relationships.remove(prior.id);
    const override = children(types, "Override").find(node => node.getAttribute("PartName") === "/" + prior.path);
    if (override) types.removeChild(override);
  }
  for (const entry of entries.slice(links.length)) references.removeChild(entry);
  if (!links.length && existing) workbook.removeChild(existing);
  else if (links.length && !existing) {
    const preceding = child(workbook, "functionGroups") ?? child(workbook, "sheets")!;
    workbook.insertBefore(references, preceding.nextSibling);
  }
  if (links.length !== original.length) {
    relationships.write();
    parts["[Content_Types].xml"] = writePart(manifest);
  }
}
