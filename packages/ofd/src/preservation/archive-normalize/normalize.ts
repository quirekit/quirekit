import { copySourceArchive, readSourceArchive } from "../archive";
import { findEncryptedSourceArchiveMember } from "../archive-directory";
import { inspectArchiveParts } from "../archive-check/references";
import { OFDSourceError } from "../error";
import { readSourceBase } from "../model/read";
import { applySourceEdits, editSourceAttribute } from "../xml/edits";
import { parseSourceXml } from "../xml/parse";
import type { SourceEdit, SourceXml } from "../xml/types";
import { archiveAdmissionBlockers, archiveEnvelopeBlockers } from "./admission";
import { hasForeignArchiveElements } from "./edits";
import { verifyArchivePageAreaPreservation, planArchivePageAreas } from "./page-areas";
import { normalizeArchivePart } from "./parts";
import { createArchiveGotoResolver } from "./targets";
import type { OFDArchiveStructureBlocker, OFDArchiveStructureResult } from "./types";

const encoder = new TextEncoder();

/**
 * Prepares a private ordinary OFD candidate for structural archive validation.
 * @param bytes - Source OFD package. Its byte array is never changed.
 * @returns Independent entry payloads and evidence. The proposed OFD-A root alone does not establish conformance.
 */
export function normalizeOFDArchiveStructure(bytes: Uint8Array): OFDArchiveStructureResult {
  const original = copySourceArchive(bytes, {});
  const encrypted = findEncryptedSourceArchiveMember(original);
  const entries = readCandidateArchive(original, encrypted);
  // Check implicit package-level protections before opening parts that may require decryption.
  const envelopes = archiveEnvelopeBlockers(entries);
  if (encrypted) envelopes.push({ clause: "6.16", path: encrypted, message: "ZIP 文件条目声明加密，须先解密。" });
  const rootEntry = entries.get("OFD.xml");
  if (!rootEntry) throw new OFDSourceError(envelopes[0]?.message ?? "Missing OFD entry: OFD.xml");
  if (envelopes.length) return { entries, archiveEntry: rootEntry.slice(), structuralPaths: [], changes: [], blockers: envelopes };

  const base = readSourceBase(original, entries);
  const sourceGraph = inspectArchiveParts(base);
  const blockers = archiveAdmissionBlockers(base, sourceGraph.parts);
  const pageAreas = blockers.length ? undefined : planArchivePageAreas(base);
  if (!pageAreas || pageAreas.blockers.length) {
    return { entries, archiveEntry: rootEntry.slice(), structuralPaths: [...sourceGraph.reachability.structural], changes: [],
      blockers: pageAreas?.blockers ?? blockers };
  }

  const changes = pageAreas.changes;
  const root = base.xml.get("OFD.xml")!;
  if (base.documentType !== "OFD") entries.set("OFD.xml", rootWithType(root, "OFD"));
  const documentPath = base.documents.keys().next().value!;
  const resolveGoto = createArchiveGotoResolver(base.xml.get(documentPath)!.root, base.pages);
  for (const path of sourceGraph.reachability.structural) {
    const node = sourceGraph.parts.get(path)?.root;
    if (!node) continue;
    const edits: SourceEdit[] = [];
    normalizeArchivePart(node, resolveGoto, { path, edits, changes, blockers });
    // A removed Actions element can start where a new Area is inserted. Remove it before insertion.
    edits.push(...(pageAreas.edits.get(path) ?? []));
    if (edits.length) {
      const text = (base.xml.get(path) ?? parseSourceXml(entries.get(path)!, path)).text;
      entries.set(path, encoder.encode(applySourceEdits(text, edits)));
    }
  }

  // Infer disconnection only from the independently reopened candidate. Ignore the outgoing edges of unrelated XML.
  const candidate = changes.length || entries.get("OFD.xml") !== rootEntry ? readSourceBase(original, entries) : base;
  if (pageAreas.edits.size) blockers.push(...verifyArchivePageAreaPreservation(candidate, pageAreas.effectiveAreas));
  const graph = candidate === base ? sourceGraph : inspectArchiveParts(candidate);
  const { structural, disconnected } = graph.reachability;
  blockers.push(...findArchiveClosureGaps(graph));
  if (!blockers.length) {
    for (const path of disconnected) {
      entries.delete(path);
      changes.push({ clause: "6.2.1 e", path, message: "去除未被主入口或可达部件引用的文件。" });
    }
  }

  const archiveEntry = blockers.length ? entries.get("OFD.xml")!.slice() : rootWithType(candidate.xml.get("OFD.xml")!, "OFD-A");
  return { entries, archiveEntry, structuralPaths: [...structural], changes, blockers };
}

/**
 * Gives unreadable encrypted ZIP entries an explicit diagnosis before structural mutation.
 * @param bytes - Owned source ZIP.
 * @param encrypted - A member with recognized encryption flags, if any.
 * @returns Owned member payloads.
 */
function readCandidateArchive(bytes: Uint8Array, encrypted: string | undefined): Map<string, Uint8Array> {
  try { return readSourceArchive(bytes, {}); }
  catch (error) {
    if (encrypted) throw new OFDSourceError(`Encrypted ZIP member: ${encrypted}`);
    throw error;
  }
}

/**
 * Identifies unresolved edges or markup that prevent a safe reachability determination.
 * @param graph - Reference graph of the independently opened candidate.
 * @returns Reasons to preserve potentially related members.
 */
function findArchiveClosureGaps(graph: ReturnType<typeof inspectArchiveParts>): OFDArchiveStructureBlocker[] {
  const gaps: OFDArchiveStructureBlocker[] = [];
  const { structural, uncertain } = graph.reachability;
  for (const edge of graph.references) {
    if (!edge.target && structural.has(edge.path)) {
      gaps.push({ clause: "6.1", path: edge.path, message: `无法找到${edge.kind}文件 ${edge.location}。` });
    }
  }
  for (const path of uncertain) {
    gaps.push({ clause: "6.2.1 e", path, message: "须确认不可读或不透明部件引用的包内文件。" });
  }
  for (const path of structural) {
    const root = graph.parts.get(path)?.root;
    if (root && hasForeignArchiveElements(root)) {
      gaps.push({ clause: "6.2.1 e", path, message: "须核对私有元素是否还引用包内文件。" });
    }
  }
  return gaps;
}

/**
 * Updates the candidate's document type without changing the rest of the root payload.
 * @param xml - Lexical OFD.xml.
 * @param type - Ordinary candidate type or prospective archive declaration.
 * @returns Updated root payload.
 */
function rootWithType(xml: SourceXml, type: "OFD" | "OFD-A"): Uint8Array {
  const edits: SourceEdit[] = [];
  editSourceAttribute(xml.root, "DocType", type, edits);
  return encoder.encode(applySourceEdits(xml.text, edits));
}
