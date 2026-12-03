import { createWorkbookCommentStore, type WorkbookCommentThread } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import { verifyXlsxPartOwnership } from "../../opc/ownership";
import { readRelationships, relationshipsPath } from "../../opc/relationships";
import type { PackageRelationship } from "../../opc/types";
import { children, parsePart, parseWorksheetPart, relationshipNs } from "../../opc/xml";
import { readXlsxLegacyComments, verifyXlsxNoteDrawing } from "../legacy/read";
import { readXlsxCommentPeople, readXlsxCommentThreads } from "../thread/read";
import type { XlsxCommentImport, XlsxLegacyComment } from "../types";
import { commentContentTypes, commentRoles, commentUuid, invalidXlsxComment } from "../xml";
import { readXlsxCommentRanges } from "./ranges";

/** @param archive - Original ZIP parts. @param workbook - Native workbook path. @param related - Workbook relationships.
 * @param sheets - Native worksheet paths by stable identity. @param restrictions - Read-only diagnostics.
 * @returns Workbook comments whose native parts can safely be replaced. */
export function readXlsxCommentPackage(archive: Readonly<Record<string, Uint8Array>>, workbook: string,
  related: ReadonlyMap<string, PackageRelationship>, sheets: ReadonlyMap<string, string>, restrictions: Set<string>): XlsxCommentImport {
  try {
    const owners = new Map<string, ReadonlySet<string>>();
    const types = new Map<string, string>();
    const worksheetRelations = new Map<string, ReadonlySet<string>>();
    const legacyDrawings = new Set<string>();
    /** @param relation - Candidate replacement part. @param owner - Declared owner. @param type - Expected media type.
     * @returns Path of the owner-local part. */
    function own(relation: PackageRelationship, owner: string, type: string): string {
      const path = relation.path;
      if (!path || owners.has(path) || !archive[path] || archive[relationshipsPath(path)]) throw invalidXlsxComment();
      owners.set(path, new Set([owner]));
      types.set(path, type);
      return path;
    }
    const peopleRelation = uniqueCommentRole(related, commentRoles.people);
    const peoplePath = peopleRelation && own(peopleRelation, workbook, commentContentTypes.people);
    const people = peoplePath ? readXlsxCommentPeople(archive[peoplePath], peoplePath) : new Map();
    const threads: WorkbookCommentThread[] = [];
    const legacyPeople = new Map<string, string>();
    for (const [sheetId, path] of sheets) {
      const relsPath = relationshipsPath(path);
      if (!archive[relsPath]) continue;
      const links = readRelationships(parsePart(archive[relsPath], relsPath), path);
      const modern = uniqueCommentRole(links, commentRoles.thread);
      const legacy = uniqueCommentRole(links, commentRoles.legacy);
      if (!modern && !legacy) continue;
      if (!legacy) throw invalidXlsxComment();
      const legacyPath = own(legacy, path, commentContentTypes.legacy);
      const notes = readXlsxLegacyComments(archive[legacyPath], legacyPath, sheetId);
      const worksheet = parseWorksheetPart(archive[path], path);
      const drawings = children(worksheet, "legacyDrawing");
      const drawing = links.get(drawings[0]?.getAttributeNS(relationshipNs, "id") ?? "");
      if (drawings.length > 1 || drawings.length && drawing?.type !== commentRoles.drawing) throw invalidXlsxComment();
      const ids = new Set([legacy.id]);
      if (drawing) {
        const target = own(drawing, path, commentContentTypes.drawing);
        verifyXlsxNoteDrawing(archive[target], target, notes);
        ids.add(drawing.id);
        legacyDrawings.add(path);
      }
      const placeholders = new Map<string, XlsxLegacyComment>();
      for (const note of notes) {
        const id = note.author.toLowerCase().startsWith("tc=") && commentUuid(note.author.slice(3));
        if (id) {
          if (placeholders.has(id) || note.id && note.id !== id) throw invalidXlsxComment();
          placeholders.set(id, note);
        } else {
          const authorId = legacyPeople.get(note.author) ?? uuidv4();
          legacyPeople.set(note.author, authorId);
          const message = { id: note.id ?? uuidv4(), author: { id: authorId, name: note.author }, text: note.text };
          threads.push({ id: message.id, cell: note.cell, kind: "note", resolved: false, messages: [message] });
        }
      }
      if (modern) {
        const part = own(modern, path, commentContentTypes.thread);
        const native = readXlsxCommentThreads(archive[part], part, sheetId, people, placeholders);
        threads.push(...readXlsxCommentRanges(worksheet, sheetId, native));
        ids.add(modern.id);
      } else if (placeholders.size) throw invalidXlsxComment();
      worksheetRelations.set(path, ids);
    }
    if (!owners.size) return { threads };
    verifyXlsxPartOwnership(archive, owners, types);
    const discussions = createWorkbookCommentStore(threads, [...sheets.keys()].map(id => ({ id }))).list();
    return { threads: discussions, graph: { peopleRelation: peopleRelation?.id, people, worksheetRelations, legacyDrawings, parts: new Set(owners.keys()) } };
  } catch {
    restrictions.add("存在无法安全写回的单元格评论或旧式批注");
    return { threads: [] };
  }
}

/** @param relationships - Owner-scoped relationship table. @param role - Full native relationship URI.
 * @returns The single part of that role, when present. */
function uniqueCommentRole(relationships: ReadonlyMap<string, PackageRelationship>, role: string): PackageRelationship | undefined {
  const parts = [...relationships.values()].filter(relation => relation.type === role);
  if (parts.length > 1) throw invalidXlsxComment();
  return parts[0];
}
