import type { Element } from "@xmldom/xmldom";
import { isWorkbookWorksheetVisible, validateWorkbookWorksheetName, workbookWorksheetVisibility,
  type WorkbookSheet, type WorkbookWorksheetIdentity } from "@quirekit/workbook";
import { relationshipsPath } from "../opc/relationships";
import { child, children, contentTypeNs, packageRelationshipNs, parsePart, readIndex, relationshipNs, rootOf, spreadNs, writePart } from "../opc/xml";
import { createXlsxWorksheetPart } from "../worksheet/template";
import { updatePrintNames } from "./names/print";
import type { XlsxPackage } from "./types";
import { clearXlsxWorksheetTabSelection, updateXlsxWorkbookViews } from "./workbook-views";

/** @param before - Original native sheet directory. @param after - Authored sheet directory.
 * @returns Whether the names, order, and identities are identical. */
export function sameWorksheetStructure(before: readonly WorkbookWorksheetIdentity[], after: readonly WorkbookWorksheetIdentity[]): boolean {
  return before.length === after.length && before.every((sheet, index) => sheet.id === after[index]?.id && sheet.name === after[index]?.name);
}

/** @param before - Original native sheet directory. @param after - Authored sheet directory.
 * @returns Whether directory structure and visibility are both unchanged. */
export function sameWorksheetDirectory(before: readonly WorkbookWorksheetIdentity[], after: readonly WorkbookWorksheetIdentity[]): boolean {
  return sameWorksheetStructure(before, after) && before.every((sheet, index) => (sheet.visibility ?? "visible") === (after[index]?.visibility ?? "visible"));
}

/** @param directory - Worksheets to register. @param original - Native paths keyed by their unchanged identities. */
export function assertWorksheetDirectory(directory: readonly WorkbookSheet[], original: ReadonlyMap<string, string>): void {
  if (!directory.length || new Set(directory.map(sheet => sheet.id)).size !== directory.length
    || new Set(directory.map(sheet => sheet.name.toUpperCase())).size !== directory.length) {
    throw new Error("工作簿应至少保留一张工作表，工作表的标识和名称必须唯一。");
  }
  if (!directory.some(isWorkbookWorksheetVisible)) throw new Error("工作簿应至少保留一张可见工作表。");
  for (const sheet of directory) {
    validateWorkbookWorksheetName(sheet.name);
    workbookWorksheetVisibility(sheet.visibility);
    if (sheet.origin && original.has(sheet.id)) throw new Error("现有工作表不能替换其原始部件。");
  }
}

/** @param node - Native directory entry. @param sheet - Committed worksheet state. */
export function writeXlsxWorksheetVisibility(node: Element, sheet: WorkbookWorksheetIdentity): void {
  const visibility = sheet.visibility ?? "visible";
  if ((node.getAttribute("state") || "visible") === visibility) return;
  if (visibility === "visible") node.removeAttribute("state");
  else node.setAttribute("state", visibility);
}

/** @param workbook - Mutable native workbook root. @param source - Original package.
 * @param parts - Mutable output parts. @param directory - Committed worksheet directory.
 * @returns Native part paths keyed by current session IDs. */
export function writeWorksheetDirectory(
  workbook: Element, source: XlsxPackage, parts: Record<string, Uint8Array>, directory: readonly WorkbookWorksheetIdentity[]
): ReadonlyMap<string, string> {
  const before = source.baseline?.sheets;
  if (!before || sameWorksheetDirectory(before, directory)) return source.sheetPaths;
  const sheets = child(workbook, "sheets")!;
  const original = new Map(children(sheets, "sheet").map(sheet => [sheet.getAttribute("sheetId") || sheet.getAttributeNS(relationshipNs, "id"), sheet]));
  const formerlyVisible = new Set(before.filter(isWorkbookWorksheetVisible).map(({ id }) => id));
  // A visibility edit lives in the directory and the affected views; the worksheet relationships retain their native identities.
  if (sameWorksheetStructure(before, directory)) {
    for (const sheet of directory) writeXlsxWorksheetVisibility(original.get(sheet.id)!, sheet);
    updateXlsxWorkbookViews(workbook, before, directory);
    clearHiddenSelections(parts, source.sheetPaths, directory, formerlyVisible);
    return source.sheetPaths;
  }
  const paths = new Map(source.sheetPaths);
  const relPath = relationshipsPath(source.workbookPath);
  const relsXml = parsePart(parts[relPath], relPath);
  const rels = rootOf(relsXml, packageRelationshipNs, "Relationships");
  const typesPath = "[Content_Types].xml";
  const typesXml = parsePart(parts[typesPath], typesPath);
  const types = rootOf(typesXml, contentTypeNs, "Types");
  const overrides = new Map(children(types, "Override").map(node => [node.getAttribute("PartName"), node]));
  const relationships = new Map(children(rels, "Relationship").map(relation => [relation.getAttribute("Id"), relation]));

  const live = new Set(directory.map(sheet => sheet.id));
  const reservedIds = new Set([...original.values()].map(node => readIndex(node, "sheetId")));
  const reservedPaths = new Set(Object.keys(parts).map(path => path.toLowerCase()));
  const workbookDir = source.workbookPath.slice(0, source.workbookPath.lastIndexOf("/") + 1);
  let sheetSerial = 1, relationshipSerial = 1, partSerial = 1;
  // Preserve all three native identifiers on surviving sheets. Copies always have their own part.
  for (const sheet of directory) {
    let node = original.get(sheet.id);
    if (!node) {
      while (reservedIds.has(sheetSerial)) sheetSerial++;
      while (relationships.has(`rId${relationshipSerial}`)) relationshipSerial++;
      while (reservedPaths.has(`${workbookDir}worksheets/sheet${partSerial}.xml`.toLowerCase())) partSerial++;
      const relationshipId = `rId${relationshipSerial++}`;
      const target = `worksheets/sheet${partSerial++}.xml`;
      const path = workbookDir + target;
      node = workbook.ownerDocument!.createElementNS(spreadNs, "sheet");
      node.setAttribute("sheetId", String(sheetSerial++));
      node.setAttributeNS(relationshipNs, "r:id", relationshipId);
      paths.set(sheet.id, path);
      const originalId = sheet.origin?.sheetId;
      const originalPath = originalId && source.sheetPaths.get(originalId);
      parts[path] = originalId && originalPath
        ? copyWorksheetPart(parts[originalPath], originalPath, source.drawingGraphs?.has(originalId) === true,
          source.hyperlinkRelations?.has(originalId) === true, source.commentGraph?.legacyDrawings.has(originalPath) === true)
        : createXlsxWorksheetPart();
      const relationship = relsXml.createElementNS(packageRelationshipNs, "Relationship");
      relationship.setAttribute("Id", relationshipId);
      relationship.setAttribute("Type", relationshipNs + "/worksheet");
      relationship.setAttribute("Target", target);
      rels.appendChild(relationship);
      const override = typesXml.createElementNS(contentTypeNs, "Override");
      override.setAttribute("PartName", "/" + path);
      override.setAttribute("ContentType", "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml");
      types.appendChild(override);
    }
    node.setAttribute("name", sheet.name);
    writeXlsxWorksheetVisibility(node, sheet);
    sheets.appendChild(node);
  }
  for (const [id, sheet] of original) {
    if (!id || live.has(id)) continue;
    const path = paths.get(id)!;
    const relationship = relationships.get(sheet.getAttributeNS(relationshipNs, "id"));
    const override = overrides.get("/" + path);
    sheets.removeChild(sheet);
    if (relationship) rels.removeChild(relationship);
    if (override) types.removeChild(override);
    delete parts[path];
    delete parts[relationshipsPath(path)];
    paths.delete(id);
  }
  parts[relPath] = writePart(relsXml);
  parts[typesPath] = writePart(typesXml);
  updateXlsxWorkbookViews(workbook, before, directory);
  clearHiddenSelections(parts, paths, directory, formerlyVisible);
  updatePrintNames(workbook, before, directory);
  return paths;
}

/** @param parts - Output archive. @param paths - Committed native worksheets by stable ID.
 * @param directory - Current worksheet directory. @param formerlyVisible - Original visible worksheet IDs. */
function clearHiddenSelections(parts: Record<string, Uint8Array>, paths: ReadonlyMap<string, string>,
  directory: readonly WorkbookWorksheetIdentity[], formerlyVisible: ReadonlySet<string>): void {
  for (const sheet of directory) {
    const path = paths.get(sheet.id);
    if (path && formerlyVisible.has(sheet.id) && !isWorkbookWorksheetVisible(sheet)) clearXlsxWorksheetTabSelection(parts, path);
  }
}

/** @param bytes - Original worksheet bytes. @param path - Original part path.
 * @param managedDrawing - Whether the chart writer rebuilds this copy's drawings from its snapshot.
 * @param managedLinks - Whether the codec regenerates the copy's native cell links.
 * @param managedNotes - Whether the codec regenerates the copy's legacy comment drawing.
 * @returns Independent worksheet part with its own view selection and relationships. */
function copyWorksheetPart(bytes: Uint8Array | undefined, path: string, managedDrawing: boolean, managedLinks: boolean, managedNotes: boolean): Uint8Array {
  const document = parsePart(bytes, path);
  const worksheet = rootOf(document, spreadNs, "worksheet");
  const drawing = managedDrawing && child(worksheet, "drawing");
  if (drawing) worksheet.removeChild(drawing);
  const links = managedLinks && child(worksheet, "hyperlinks");
  if (links) worksheet.removeChild(links);
  const notes = managedNotes && child(worksheet, "legacyDrawing");
  if (notes) worksheet.removeChild(notes);
  // Background images are re-linked to the copied worksheet after its new part is installed.
  const background = child(worksheet, "picture");
  if (background) worksheet.removeChild(background);
  const views = child(worksheet, "sheetViews");
  if (views) for (const view of children(views, "sheetView")) view.removeAttribute("tabSelected");
  return writePart(document);
}
