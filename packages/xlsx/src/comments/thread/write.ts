import { strToU8 } from "fflate";
import type { WorkbookCommentThread } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import { parsePart, rootOf, writePart } from "../../opc/xml";
import { encodeXlsxText } from "../../worksheet/text";
import type { XlsxCommentPerson } from "../types";
import { commentGuid, commentReference, commentUuid, invalidXlsxComment, threadedCommentsNs } from "../xml";

/** @param path - Native people part path. @param threads - Discussions to save. @param prior - Native source identity mappings.
 * @returns The people directory and consistent IDs to reference inside individual messages. */
export function writeXlsxCommentPeople(path: string, threads: readonly WorkbookCommentThread[], prior?: ReadonlyMap<string, XlsxCommentPerson>) {
  const document = parsePart(strToU8('<personList xmlns="' + threadedCommentsNs + '"/>'), path);
  const root = rootOf(document, threadedCommentsNs, "personList");
  const ids = new Map<string, string>();
  const allocated = new Set<string>();
  for (const thread of threads) {
    for (const { author } of thread.messages) {
      if (ids.has(author.id)) continue;
      const native = commentUuid(author.id);
      const id = native && !allocated.has(native) ? native : uuidv4();
      ids.set(author.id, id);
      allocated.add(id);
      const person = document.createElementNS(threadedCommentsNs, "person");
      person.setAttribute("id", commentGuid(id));
      person.setAttribute("displayName", encodeXlsxText(author.name));
      const retained = prior?.get(id);
      if (retained?.name === author.name) {
        if (retained.userId !== undefined) person.setAttribute("userId", retained.userId);
        if (retained.providerId !== undefined) person.setAttribute("providerId", retained.providerId);
      }
      root.appendChild(person);
    }
  }
  return { bytes: writePart(document), ids };
}

/** @param path - Worksheet's modern comment part. @param threads - Canonical threads at worksheet coordinates.
 * @param people - Native author IDs. @returns XLSX threaded comments XML. */
export function writeXlsxCommentThreads(path: string, threads: readonly WorkbookCommentThread[], people: ReadonlyMap<string, string>): Uint8Array {
  const document = parsePart(strToU8('<ThreadedComments xmlns="' + threadedCommentsNs + '"/>'), path);
  const root = rootOf(document, threadedCommentsNs, "ThreadedComments");
  for (const thread of threads) {
    const ref = commentReference(thread.cell);
    for (const message of thread.messages) {
      const id = people.get(message.author.id);
      if (!id) throw invalidXlsxComment();
      const element = document.createElementNS(threadedCommentsNs, "threadedComment");
      element.setAttribute("ref", ref);
      element.setAttribute("id", commentGuid(message.id));
      element.setAttribute("personId", commentGuid(id));
      if (message.id !== thread.id) element.setAttribute("parentId", commentGuid(thread.id));
      else if (thread.resolved) element.setAttribute("done", "1");
      if (message.createdAt !== undefined) element.setAttribute("dT", new Date(message.createdAt).toISOString());
      const text = document.createElementNS(threadedCommentsNs, "text");
      text.appendChild(document.createTextNode(encodeXlsxText(message.text)));
      element.appendChild(text);
      root.appendChild(element);
    }
  }
  return writePart(document);
}
