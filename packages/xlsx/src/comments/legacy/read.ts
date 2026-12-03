import { workbookColumns, workbookRows } from "@quirekit/workbook";
import { child, children, parsePart, readIndex, rootOf, spreadNs } from "../../opc/xml";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { decodeXlsxText } from "../../worksheet/text";
import type { XlsxLegacyComment } from "../types";
import { commentAddress, commentUuid, invalidXlsxComment, vmlExcelNs, vmlNs, vmlOfficeNs } from "../xml";

/** @param bytes - Legacy note part. @param path - Native package path. @param sheetId - Owning worksheet.
 * @returns Plain notes in document order, including native placeholders. */
export function readXlsxLegacyComments(bytes: Uint8Array | undefined, path: string, sheetId: string): XlsxLegacyComment[] {
  const root = rootOf(parsePart(bytes, path), spreadNs, "comments");
  const authors = child(root, "authors"), list = child(root, "commentList");
  if (!authors || !list || children(root).length !== 2) throw invalidXlsxComment();
  const names = children(authors).map(node => {
    if (node.namespaceURI !== spreadNs || node.localName !== "author" || children(node).length) throw invalidXlsxComment();
    return decodeXlsxText(node.textContent ?? "").trim();
  });
  return children(list).map(node => {
    if (node.namespaceURI !== spreadNs || node.localName !== "comment"
      || !hasKnownAttributes(node, ["ref", "authorId", "shapeId", "guid"])) throw invalidXlsxComment();
    const author = names[readIndex(node, "authorId") ?? -1];
    const cell = commentAddress(sheetId, node.getAttribute("ref") ?? "");
    const id = commentUuid(node.getAttribute("guid"));
    const body = child(node, "text");
    if (!author || !body || body.namespaceURI !== spreadNs || children(node).length !== 1) throw invalidXlsxComment();
    const atoms = children(body);
    // A threaded placeholder's style is for older readers only. Its native discussion
    // retains the text and attribution even when the compatibility body is styled.
    const placeholder = /^tc=/iu.test(author);
    const text = atoms.map(item => {
      if (item.namespaceURI === spreadNs && item.localName === "t" && !children(item).length) return item.textContent ?? "";
      const run = placeholder && item.namespaceURI === spreadNs && item.localName === "r" && child(item, "t");
      if (run && !children(run).length) return run.textContent ?? "";
      throw invalidXlsxComment();
    }).join("");
    return { cell, author, text: decodeXlsxText(text), ...(id && { id }) };
  });
}

/** @param bytes - VML belonging to the worksheet. @param path - VML part name.
 * @param notes - Structured comment entries. Rejects graphics and mismatched note anchors. */
export function verifyXlsxNoteDrawing(bytes: Uint8Array | undefined, path: string, notes: readonly XlsxLegacyComment[]): void {
  const root = parsePart(bytes, path).documentElement;
  if (!root || root.localName !== "xml") throw invalidXlsxComment();
  const anchors = new Set(notes.map(({ cell: { row, column } }) => row + ":" + column));
  if (anchors.size !== notes.length) throw invalidXlsxComment();
  for (const node of children(root)) {
    if (node.namespaceURI === vmlOfficeNs && node.localName === "shapelayout" || node.namespaceURI === vmlNs && node.localName === "shapetype") continue;
    if (node.namespaceURI !== vmlNs || node.localName !== "shape"
      || !hasKnownChildren(node, ["fill", "stroke", "shadow", "path", "textbox", "ClientData"], vmlNs, { ClientData: vmlExcelNs })
      || child(node, "textbox")?.textContent?.trim() || /visibility\s*:\s*visible/iu.test(node.getAttribute("style") ?? "")) throw invalidXlsxComment();
    const client = child(node, "ClientData");
    if (client?.namespaceURI !== vmlExcelNs || client.getAttribute("ObjectType") !== "Note"
      || !hasKnownChildren(client, ["MoveWithCells", "SizeWithCells", "Anchor", "AutoFill", "Row", "Column"])) {
      throw invalidXlsxComment();
    }
    const row = noteCoordinate(child(client, "Row")?.textContent), column = noteCoordinate(child(client, "Column")?.textContent);
    if (!Number.isSafeInteger(row) || row >= workbookRows || !Number.isSafeInteger(column) || column >= workbookColumns) throw invalidXlsxComment();
    if (!anchors.delete(row + ":" + column)) throw invalidXlsxComment();
  }
  if (anchors.size) throw invalidXlsxComment();
}

/** @param text - VML zero-based position. @returns Number or an invalid sentinel. */
function noteCoordinate(text: string | null | undefined): number {
  const value = text?.trim();
  return value && /^\d+$/u.test(value) ? Number(value) : NaN;
}
