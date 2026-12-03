import { maximumWorkbookCommentLength, workbookColumns, workbookRows, type WorkbookAddress, type WorkbookCommentThread } from "@quirekit/workbook";
import { strToU8 } from "fflate";
import { child, parsePart, rootOf, spreadNs, writePart } from "../../opc/xml";
import { encodeXlsxText, insertXlsxText } from "../../worksheet/text";
import { commentGuid, commentReference, vmlExcelNs, vmlNs, vmlOfficeNs } from "../xml";

/** @param path - Native legacy note part. @param discussions - Notes and thread roots on this sheet.
 * @returns Legacy notes and compatibility placeholders readable by older clients. */
export function writeXlsxLegacyComments(path: string, discussions: readonly WorkbookCommentThread[]): Uint8Array {
  const document = parsePart(strToU8('<comments xmlns="' + spreadNs + '"><authors/><commentList/></comments>'), path);
  const root = rootOf(document, spreadNs, "comments"), authors = child(root, "authors")!, list = child(root, "commentList")!;
  const names = new Map<string, number>();
  for (const thread of discussions) {
    const author = thread.kind === "note" ? thread.messages[0].author.name : "tc=" + commentGuid(thread.id);
    let index = names.get(author);
    if (index === undefined) {
      index = names.size;
      names.set(author, index);
      insertXlsxText(document, authors, "author", encodeXlsxText(author));
    }
    const note = document.createElementNS(spreadNs, "comment");
    note.setAttribute("ref", commentReference(thread.cell));
    note.setAttribute("authorId", String(index));
    note.setAttribute("guid", commentGuid(thread.id));
    const text = document.createElementNS(spreadNs, "text");
    insertXlsxText(document, text, "t", encodeXlsxText(legacyBody(thread)));
    note.appendChild(text);
    list.appendChild(note);
  }
  return writePart(document);
}

/** @param thread - Current note or discussion. @returns A readable note body within the legacy text limit. */
function legacyBody(thread: WorkbookCommentThread): string {
  if (thread.kind === "note") return thread.messages[0].text;
  let body = thread.resolved ? "已解决\n" : "";
  for (const [index, { author, text }] of thread.messages.entries()) {
    body += (index === 0 ? "" : "\n\n") + author.name + "\n" + text;
    if (body.length > maximumWorkbookCommentLength) {
      return body.slice(0, maximumWorkbookCommentLength - 1).replace(/[\uD800-\uDBFF]$/u, "") + "…";
    }
  }
  return body;
}

/** @param discussions - Notes in the same order as the legacy entries. @returns Hidden note shapes anchored to their cells. */
export function writeXlsxNoteDrawing(discussions: readonly WorkbookCommentThread[]): Uint8Array {
  const shapes = discussions.map(({ cell }, index) =>
    `<v:shape id="_x0000_s${1025 + index}" type="#_x0000_t202" style="position:absolute;width:108pt;height:60pt;visibility:hidden;z-index:${index + 1}" fillcolor="#ffffe1" o:insetmode="auto">`
    + '<v:fill color2="#ffffe1"/><v:shadow color="black" obscured="t"/><v:path o:connecttype="none"/><v:textbox><div/></v:textbox>'
    + `<x:ClientData ObjectType="Note"><x:MoveWithCells/><x:SizeWithCells/><x:Anchor>${legacyAnchor(cell)}</x:Anchor><x:AutoFill>False</x:AutoFill>`
    + `<x:Row>${cell.row}</x:Row><x:Column>${cell.column}</x:Column></x:ClientData></v:shape>`);
  return strToU8(`<xml xmlns:v="${vmlNs}" xmlns:o="${vmlOfficeNs}" xmlns:x="${vmlExcelNs}">`
    + '<o:shapelayout v:ext="edit"><o:idmap v:ext="edit" data="1"/></o:shapelayout>'
    + '<v:shapetype id="_x0000_t202" coordsize="21600,21600" o:spt="202" path="m,l,21600r21600,l21600,xe">'
    + '<v:stroke joinstyle="miter"/><v:path gradientshapeok="t" o:connecttype="rect"/></v:shapetype>'
    + shapes.join("") + "</xml>");
}

/** @param cell - Zero-based note position. @returns Default legacy tooltip rectangle within native sheet bounds. */
function legacyAnchor({ row, column }: WorkbookAddress): string {
  const left = Math.min(workbookColumns - 3, column + 1), top = Math.min(workbookRows - 5, Math.max(0, row - 1));
  return [left, 10, top, 4, left + 2, 10, top + 4, 4].join(", ");
}
