import { copySourceArchive, readSourceArchive } from "../archive";
import { findEncryptedSourceArchiveMember } from "../archive-directory";
import { inspectArchiveParts } from "../archive-check/references";
import { OFDSourceError } from "../error";
import { readSourceBase } from "../model/read";
import { applySourceEdits, editSourceAttribute } from "../xml/edits";
import { boundPaintElements, organizeAppearance } from "./guidance/project";
import { mergeDocuments } from "./entry/documents";
import { inspectDocumentParts } from "./entry/signed-roots";
import { parseSourceXml, sourceChildren } from "../xml/parse";
import type { SourceEdit, SourceXml } from "../xml/types";
import { archiveAdmissionBlockers, archiveEnvelopeBlockers, originalImageBlockers } from "./admission";
import { hasForeignArchiveElements } from "./edits";
import { verifyArchivePageAreaPreservation, planArchivePageAreas } from "./page-areas";
import { orderArchiveRecord, writeArchivePart } from "./sequence";
import { normalizeArchivePart } from "./parts";
import { createArchiveGotoResolver } from "./targets";
import { projectArchiveContent } from "./static-content/project";
import type { OFDArchiveProjection, OFDArchiveStructureBlocker, OFDArchiveStructureChange, OFDArchiveStructureResult } from "./types";

const encoder = new TextEncoder();

/**
 * Prepares a private ordinary OFD candidate for structural archive validation.
 * @param bytes - Source OFD package. Its byte array is never changed.
 * @param projection - Explicit static projection with checked input evidence. Without it signed sources remain blocked.
 * @returns Independent entry payloads and evidence. The proposed OFD-A root alone does not establish conformance.
 */
export function normalizeOFDArchiveStructure(bytes: Uint8Array, projection?: OFDArchiveProjection): OFDArchiveStructureResult {
  return normalizeRoot(bytes, projection);
}

/** @param bytes - Candidate bytes.
 * @param projection - Optional source-bound evidence.
 * @param other - Private multi-document context, derived only from the inspected original.
 * @returns One projected document or blockers.
 */
function normalizeRoot(bytes: Uint8Array, projection?: OFDArchiveProjection, other?: ReadonlySet<string>): OFDArchiveStructureResult {
  const original = copySourceArchive(bytes, {});
  const encrypted = findEncryptedSourceArchiveMember(original);
  const entries = readCandidateArchive(original, encrypted);
  // Check implicit package-level protections before opening parts that may require decryption.
  const envelopes = archiveEnvelopeBlockers(entries);
  if (encrypted) envelopes.push({ clause: "6.16", path: encrypted, message: "ZIP 文件条目声明加密，须先解密。" });
  const rootEntry = entries.get("OFD.xml");
  if (!rootEntry) throw new OFDSourceError(envelopes[0]?.message ?? "Missing OFD entry: OFD.xml");
  if (envelopes.length) return { entries, archiveEntry: rootEntry.slice(), structuralPaths: [], changes: [], blockers: envelopes };

  let base = readSourceBase(original, entries);
  const bodies = sourceChildren(base.xml.get("OFD.xml")!.root, "DocBody");
  if (projection && bodies.length > 1) return mergeDocuments(base, bodies, projection, normalizeRoot);
  let sourceGraph = inspectDocumentParts(base, other);
  let blockers = archiveAdmissionBlockers(base, sourceGraph.parts, !!projection);
  const imageIssues = originalImageBlockers(base, sourceGraph.parts);
  let extensionImageIds: ReadonlySet<string> | undefined;
  const changes: OFDArchiveStructureChange[] = [];
  // A projection may resolve signature blockers only. Export policy and other envelope restrictions always apply first.
  if (projection && blockers.every(item => item.clause === "6.13")) {
    const staged = projectArchiveContent(base, sourceGraph, projection);
    if (staged.blockers.length) return { entries, archiveEntry: rootEntry.slice(), structuralPaths: [], changes,
      blockers: [...staged.blockers, ...imageIssues] };
    if (staged.extensionImageIds.size) extensionImageIds = staged.extensionImageIds;
    if (staged.changes.length) {
      for (const path of staged.removed) entries.delete(path);
      for (const [path, data] of staged.writes) entries.set(path, data);
      changes.push(...staged.changes);
      base = readSourceBase(original, entries);
      sourceGraph = inspectDocumentParts(base, other);
      blockers = archiveAdmissionBlockers(base, sourceGraph.parts, !!projection);
    }
    if (projection.retainSignatures && projection.signatures.length) {
      // Only a complete match in projectSignatures permits staging the original signature tree.
      blockers = blockers.filter(item => item.clause !== "6.13");
    }
  }
  const pageAreas = blockers.length ? undefined : planArchivePageAreas(base);
  if (!pageAreas || pageAreas.blockers.length) {
    return { entries, archiveEntry: rootEntry.slice(), structuralPaths: [...sourceGraph.reachability.structural], changes,
      blockers: [...(pageAreas?.blockers ?? blockers), ...imageIssues] };
  }

  changes.push(...pageAreas.changes);
  const root = base.xml.get("OFD.xml")!;
  const version = root.root.attributes.get("Version")!.value;
  if (version !== "1.0") {
    changes.push({ clause: "GB/T 33190-2016 7.4", path: "OFD.xml",
      message: `原件声明版本 ${version}，副本按 1.0 结构重建并核验。` });
  }
  const documentPath = base.documents.keys().next().value!;
  const resolveGoto = createArchiveGotoResolver(base.xml.get(documentPath)!.root, base.pages);
  const boundPaint = boundPaintElements(base, projection);
  let checkAreas = pageAreas.edits.size > 0;
  for (const path of sourceGraph.reachability.structural) {
    const node = sourceGraph.parts.get(path)?.root;
    if (!node) continue;
    const edits: SourceEdit[] = [];
    const source = (base.xml.get(path) ?? parseSourceXml(entries.get(path)!, path)).text;
    normalizeArchivePart(node, resolveGoto, { path, source, edits, changes, blockers, boundPaint });
    // A removed Actions element can start where a new Area is inserted. Remove it before insertion.
    edits.push(...(pageAreas.edits.get(path) ?? []));
    if (writeArchivePart(entries, path, { root: node, text: source }, edits, changes, !!projection)) checkAreas = true;
  }
  if (projection) for (const path of ["OFD.xml", documentPath]) orderArchiveRecord(entries, path, changes);
  if (base.documentType !== "OFD" || version !== "1.0") {
    entries.set("OFD.xml", rootWithType(parseSourceXml(entries.get("OFD.xml")!, "OFD.xml"), "OFD"));
  }

  // Infer disconnection only from the independently reopened candidate. Ignore the outgoing edges of unrelated XML.
  let candidate = changes.length || entries.get("OFD.xml") !== rootEntry ? readSourceBase(original, entries) : base;
  blockers.push(...imageIssues);
  if (projection && !projection.forAppend && !projection.retainSignatures && !blockers.length) {
    const writes = organizeAppearance(candidate, changes, projection, blockers);
    for (const [path, payload] of writes) entries.set(path, payload);
    if (writes.size) candidate = readSourceBase(original, entries);
  }
  if (checkAreas) blockers.push(...verifyArchivePageAreaPreservation(candidate, pageAreas.effectiveAreas));
  if (imageIssues.length) return { entries, archiveEntry: entries.get("OFD.xml")!.slice(),
    structuralPaths: [...sourceGraph.reachability.structural], changes, blockers };
  // Signature digests must never keep an otherwise disconnected attachment or extension alive.
  const graph = projection?.retainSignatures ? inspectArchiveParts(candidate, true)
    : candidate === base ? sourceGraph : inspectArchiveParts(candidate);
  const { structural, disconnected } = graph.reachability;
  if (other?.size) {
    const unused = new Set(disconnected);
    for (const path of other) if (!unused.has(path)) {
      blockers.push({ clause: "6.13", path, message: "其他文档的签名文件仍被本文件引用。" });
    }
  }
  blockers.push(...findArchiveClosureGaps(graph, projection?.selfContainedData));
  if (!blockers.length) {
    for (const path of disconnected) {
      entries.delete(path);
      changes.push({ clause: "6.2.1 e", path, message: "去除未被主入口或可达部件引用的文件。" });
    }
  }

  const archiveEntry = blockers.length ? entries.get("OFD.xml")!.slice() : rootWithType(candidate.xml.get("OFD.xml")!, "OFD-A");
  return { entries, archiveEntry, ...(extensionImageIds && { extensionImageIds }), structuralPaths: [...structural], changes, blockers };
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
 * @param selfContainedData - Checked inline data parts. This exception only applies to CustomTag FileLoc.
 * @returns Reasons to preserve potentially related members.
 */
function findArchiveClosureGaps(graph: ReturnType<typeof inspectArchiveParts>,
  selfContainedData?: ReadonlySet<string>): OFDArchiveStructureBlocker[] {
  const gaps: OFDArchiveStructureBlocker[] = [];
  const { structural, uncertain } = graph.reachability;
  for (const edge of graph.references) {
    if (!edge.target && structural.has(edge.path)) {
      gaps.push({ clause: "6.1", path: edge.path, message: edge.imageIssue ?? `无法找到${edge.kind}文件 ${edge.location}。` });
    }
  }
  const trusted = new Set<string>(), shared = new Set<string>();
  for (const edge of graph.references) {
    if (!edge.target || !structural.has(edge.path)) continue;
    if (edge.kind === "自定义数据" && selfContainedData?.has(edge.target)) trusted.add(edge.target);
    else shared.add(edge.target);
  }
  for (const path of uncertain) {
    if (trusted.has(path) && !shared.has(path)) continue;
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
 * Declares the candidate's document type and 2016 format version in the existing lexical root.
 * @param xml - Lexical OFD.xml.
 * @param type - Ordinary candidate type or prospective archive declaration.
 * @returns Updated root payload.
 */
function rootWithType(xml: SourceXml, type: "OFD" | "OFD-A"): Uint8Array {
  const edits: SourceEdit[] = [];
  editSourceAttribute(xml.root, "DocType", type, edits);
  if (xml.root.attributes.get("Version")?.value !== "1.0") editSourceAttribute(xml.root, "Version", "1.0", edits);
  return encoder.encode(applySourceEdits(xml.text, edits));
}
