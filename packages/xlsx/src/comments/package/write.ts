import { createWorkbookCommentStore, sameWorkbookCommentThread, type WorkbookCommentThread, type WorkbookSnapshot } from "@quirekit/workbook";
import { editPartRelationships, relationshipsPath } from "../../opc/relationships";
import { child, children, contentTypeNs, parsePart, relationshipNs, rootOf, spreadNs, writePart } from "../../opc/xml";
import type { XlsxPackage } from "../../package/types";
import { writeXlsxLegacyComments, writeXlsxNoteDrawing } from "../legacy/write";
import { writeXlsxCommentPeople, writeXlsxCommentThreads } from "../thread/write";
import { commentContentTypes, commentReference, commentRoles, invalidXlsxComment } from "../xml";
import { writeXlsxCommentRanges } from "./ranges";

/** @param before - Retained source snapshot. @param after - Saved document. @returns Whether the comments require native writes. */
export function sameXlsxComments(before: WorkbookSnapshot | undefined, after: WorkbookSnapshot): boolean {
  const original = before?.commentThreads ?? [], current = after.commentThreads ?? [];
  if (original.length !== current.length) return false;
  const byId = new Map(original.map(thread => [thread.id, thread]));
  // Older writers omit note GUIDs. Each room replica can import a different
  // generated ID from the same source while the original note stays unchanged.
  const notes = new Map(original.filter(thread => thread.kind === "note").map(thread => [noteKey(thread), thread.messages[0]]));
  return current.every(thread => {
    if (thread.kind !== "note") return sameWorkbookCommentThread(byId.get(thread.id) ?? null, thread);
    const saved = notes.get(noteKey(thread)), message = thread.messages[0];
    return saved?.author.name === message.author.name && saved.text === message.text;
  });
}

/** @param thread - Legacy note. @returns Its worksheet-qualified native anchor. */
function noteKey(thread: WorkbookCommentThread): string {
  return JSON.stringify([thread.cell.sheetId, commentReference(thread.cell)]);
}

/** @param source - Original graph, when present. @param parts - Staged ZIP parts. @param snapshot - Committed workbook.
 * @param paths - Final worksheet paths after directory edits. */
export function writeWorkbookComments(source: XlsxPackage, parts: Record<string, Uint8Array>, snapshot: WorkbookSnapshot,
  paths: ReadonlyMap<string, string>): void {
  if (sameXlsxComments(source.baseline, snapshot)) return;
  const typesPath = "[Content_Types].xml";
  const manifest = parsePart(parts[typesPath], typesPath);
  const types = rootOf(manifest, contentTypeNs, "Types");
  const native = editPartRelationships(parts, source.workbookPath);
  const old = source.commentGraph;

  // Dispose only parts owned by comments. Worksheet layout, charts and hyperlink
  // relationships have already been staged and remain on the same native sheet.
  if (old) {
    if (old.peopleRelation) native.remove(old.peopleRelation);
    for (const [path, ids] of old.worksheetRelations) {
      if (!parts[path]) continue;
      const links = editPartRelationships(parts, path);
      for (const id of ids) links.remove(id);
      links.write();
      writeWorksheetCommentMetadata(parts, path, []);
    }
    for (const path of old.parts) delete parts[path];
    for (const node of children(types, "Override")) {
      if (old.parts.has((node.getAttribute("PartName") ?? "").slice(1))) types.removeChild(node);
    }
  }
  const reserved = new Set(Object.keys(parts).map(path => path.toLowerCase()));
  for (const node of children(types, "Override")) reserved.add((node.getAttribute("PartName") ?? "").slice(1).toLowerCase());
  const folder = source.workbookPath.slice(0, source.workbookPath.lastIndexOf("/") + 1);
  let serial = 1;
  /** @param stem - Relative base path. @param suffix - Filename extension. @param type - OPC content type.
   * @returns Newly registered part name. */
  function allocate(stem: string, suffix: string, type: string): string {
    let path: string;
    do { path = folder + stem + serial++ + suffix; } while (reserved.has(path.toLowerCase()) || reserved.has(relationshipsPath(path).toLowerCase()));
    reserved.add(path.toLowerCase());
    const override = manifest.createElementNS(contentTypeNs, "Override");
    override.setAttribute("PartName", "/" + path);
    override.setAttribute("ContentType", type);
    types.appendChild(override);
    return path;
  }

  const groups = new Map<string, WorkbookCommentThread[]>();
  const threads: WorkbookCommentThread[] = [];
  for (const thread of createWorkbookCommentStore(snapshot.commentThreads ?? [], snapshot.sheets).list()) {
    const path = paths.get(thread.cell.sheetId);
    if (!path) throw invalidXlsxComment();
    const group = groups.get(path) ?? [];
    group.push(thread);
    groups.set(path, group);
    if (thread.kind === "thread") threads.push(thread);
  }
  let people: ReadonlyMap<string, string> = new Map();
  if (threads.length) {
    const path = allocate("persons/person", ".xml", commentContentTypes.people);
    const directory = writeXlsxCommentPeople(path, threads, old?.people);
    parts[path] = directory.bytes;
    people = directory.ids;
    native.add(commentRoles.people, "/" + path);
  }
  for (const [path, group] of groups) {
    group.sort((left, right) => left.cell.row - right.cell.row || left.cell.column - right.cell.column);
    const links = editPartRelationships(parts, path);
    const legacy = allocate("comments/comment", ".xml", commentContentTypes.legacy);
    const drawing = allocate("drawings/notes", ".vml", commentContentTypes.drawing);
    parts[legacy] = writeXlsxLegacyComments(legacy, group);
    parts[drawing] = writeXlsxNoteDrawing(group);
    links.add(commentRoles.legacy, "/" + legacy);
    writeWorksheetCommentMetadata(parts, path, group, links.add(commentRoles.drawing, "/" + drawing));
    const discussions = group.filter(thread => thread.kind === "thread");
    if (discussions.length) {
      const modern = allocate("threadedComments/threadedComment", ".xml", commentContentTypes.thread);
      parts[modern] = writeXlsxCommentThreads(modern, discussions, people);
      links.add(commentRoles.thread, "/" + modern);
    }
    links.write();
  }
  native.write();
  parts[typesPath] = writePart(manifest);
}

/** @param parts - Staged archive. @param path - Worksheet URI. @param threads - Final worksheet discussions.
 * @param id - New drawing relationship ID, or omit to remove the note drawing. */
function writeWorksheetCommentMetadata(parts: Record<string, Uint8Array>, path: string, threads: readonly WorkbookCommentThread[], id?: string): void {
  const document = parsePart(parts[path], path);
  const sheet = rootOf(document, spreadNs, "worksheet");
  const previous = child(sheet, "legacyDrawing");
  if (previous) sheet.removeChild(previous);
  if (id) {
    const reference = document.createElementNS(spreadNs, "legacyDrawing");
    reference.setAttributeNS(relationshipNs, "r:id", id);
    const successor = children(sheet).find(element => [
      "legacyDrawingHF", "picture", "oleObjects", "controls", "webPublishItems", "tableParts", "extLst"
    ].includes(element.localName ?? ""));
    sheet.insertBefore(reference, successor ?? null);
  }
  writeXlsxCommentRanges(sheet, threads);
  parts[path] = writePart(document);
}
