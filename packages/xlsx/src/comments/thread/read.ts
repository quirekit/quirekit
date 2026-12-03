import type { Element } from "@xmldom/xmldom";
import type { WorkbookCommentAuthor, WorkbookCommentMessage, WorkbookCommentThread } from "@quirekit/workbook";
import { child, children, isTrue, parsePart, rootOf } from "../../opc/xml";
import { hasKnownAttributes } from "../../opc/shape";
import { decodeXlsxText } from "../../worksheet/text";
import type { XlsxCommentPerson, XlsxLegacyComment } from "../types";
import { commentAddress, commentReference, commentUuid, invalidXlsxComment, threadedCommentsNs } from "../xml";

/** @param bytes - Native directory bytes. @param path - Directory part name. @returns People by native ID. */
export function readXlsxCommentPeople(bytes: Uint8Array | undefined, path: string): ReadonlyMap<string, XlsxCommentPerson> {
  const root = rootOf(parsePart(bytes, path), threadedCommentsNs, "personList");
  const people = new Map<string, XlsxCommentPerson>();
  for (const node of children(root)) {
    if (node.namespaceURI !== threadedCommentsNs || node.localName !== "person" || children(node).length
      || !hasKnownAttributes(node, ["id", "displayName", "userId", "providerId"])) throw invalidXlsxComment();
    const id = commentUuid(node.getAttribute("id"));
    const name = decodeXlsxText(node.getAttribute("displayName") ?? "").trim();
    if (!id || people.has(id) || !name || name.length > 120) throw invalidXlsxComment();
    people.set(id, { id, name, userId: node.getAttribute("userId") ?? undefined, providerId: node.getAttribute("providerId") ?? undefined });
  }
  return people;
}

/** @param bytes - Native discussions. @param path - Thread part name. @param sheetId - Owning worksheet.
 * @param people - Imported persons. @param placeholders - Legacy note references corresponding to the root messages.
 * @returns Complete threaded discussions and the placeholders they consume. */
export function readXlsxCommentThreads(bytes: Uint8Array | undefined, path: string, sheetId: string,
  people: ReadonlyMap<string, WorkbookCommentAuthor>, placeholders: ReadonlyMap<string, XlsxLegacyComment>): WorkbookCommentThread[] {
  const root = rootOf(parsePart(bytes, path), threadedCommentsNs, "ThreadedComments");
  const entries = children(root).map(node => readMessage(node, people));
  const roots = new Map<string, WorkbookCommentThread>();
  const messages = new Map<string, WorkbookCommentMessage[]>();
  for (const { message, parent, ref, done } of entries) {
    if (parent) continue;
    const placeholder = placeholders.get(message.id);
    if (!placeholder || roots.has(message.id) || ref && commentReference(commentAddress(sheetId, ref)) !== commentReference(placeholder.cell)) {
      throw invalidXlsxComment();
    }
    roots.set(message.id, { id: message.id, cell: placeholder.cell, kind: "thread", resolved: done, messages: [message] });
    messages.set(message.id, []);
  }
  for (const { message, parent, ref, done } of entries) {
    if (!parent) continue;
    const thread = roots.get(parent);
    if (!thread || done || ref && commentReference(commentAddress(sheetId, ref)) !== commentReference(thread.cell)) throw invalidXlsxComment();
    messages.get(parent)!.push(message);
  }
  if (!roots.size || roots.size !== placeholders.size) throw invalidXlsxComment();
  return [...roots.values()].map(thread => ({ ...thread, messages: [thread.messages[0], ...messages.get(thread.id)!] }));
}

/** @param node - Native threaded comment entry. @param people - Named directory.
 * @returns Its message, source anchor and reply/resolve information. */
function readMessage(node: Element, people: ReadonlyMap<string, WorkbookCommentAuthor>) {
  if (node.namespaceURI !== threadedCommentsNs || node.localName !== "threadedComment"
    || !hasKnownAttributes(node, ["id", "personId", "parentId", "ref", "dT", "done"])) throw invalidXlsxComment();
  const text = child(node, "text");
  if (text?.namespaceURI !== threadedCommentsNs || children(node).length !== 1 || children(text).length) throw invalidXlsxComment();
  const id = commentUuid(node.getAttribute("id"));
  const author = people.get(commentUuid(node.getAttribute("personId")) ?? "");
  const rawParent = node.getAttribute("parentId");
  const parent = commentUuid(rawParent);
  const done = node.getAttribute("done");
  if (!id || !author || rawParent && !parent || done !== null && !["1", "0", "true", "false"].includes(done)) throw invalidXlsxComment();
  const date = node.getAttribute("dT");
  const createdAt = date ? Date.parse(/[zZ]$|[+-]\d{2}:\d{2}$/u.test(date) ? date : date + "Z") : undefined;
  const message: WorkbookCommentMessage = { id, author, text: decodeXlsxText(text.textContent ?? ""), ...(createdAt !== undefined && { createdAt }) };
  return { message, parent, ref: node.getAttribute("ref"), done: isTrue(done) };
}
