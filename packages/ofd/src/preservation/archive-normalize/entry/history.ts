import { readSourceArchive, resolveSourceLocation, writeSourceArchive } from "../../archive";
import { inspectArchiveParts } from "../../archive-check/references";
import { readSourceBase } from "../../model/read";
import { escapeAnnotationText } from "../../structure/annotations/write";
import { requireVersionBudget } from "../../versions/scopes";
import { applySourceEdits } from "../../xml/edits";
import { ofdElementName } from "../../xml/names";
import { parseSourceXml, sourceChild, sourceChildren } from "../../xml/parse";
import { archiveEnvelopeBlockers } from "../admission";

const encoder = new TextEncoder();

/**
 * Separate the current root from the complete revision inventories in tables 70 and 71.
 * Directly shared files may be restored only if they survived normalization byte for byte.
 * @param input - Original, single-document, unencrypted package.
 * @returns Independent check inputs and a reassembler bound to these exact bytes.
 */
export function readOFDArchiveHistory(input: Uint8Array) {
  const files = readSourceArchive(input, {}), base = readSourceBase(input, files);
  const entry = base.xml.get("OFD.xml")!, bodies = sourceChildren(entry.root, "DocBody"), body = bodies[0]!;
  const direct = sourceChild(body, "DocRoot"), list = sourceChild(body, "Versions");
  if (base.versionIssue) throw new Error(base.versionIssue);
  if (archiveEnvelopeBlockers(files).length || base.signatureStatus !== "absent" || bodies.length !== 1
    || !list || !base.versions.length || direct && !direct.text.trim()) {
    throw new Error("版本入口不完整、受保护或不能独立核验。");
  }
  requireVersionBudget(base.versions, files);

  // Table 3 permits an absent direct root. Appendix A.1 requires one on output.
  // Only the reader's unambiguous package default can fill this gap, never a UI selection.
  const main = direct ? resolveSourceLocation("OFD.xml", direct.text.trim()) : base.selectedVersions[0]!.documentPath;
  const current = new Map(files);
  current.set("OFD.xml", isolatedEntry(main));
  const protectedFiles = new Map<string, Uint8Array>();
  const snapshots: { id: string; bytes: Uint8Array; names: Set<string> }[] = [];
  for (const { id, path, documentPath, files: members } of base.versions) {
    protectedFiles.set(path, files.get(path)!);
    const isolated = new Map<string, Uint8Array>(), names = new Set<string>();
    for (const { path: target } of members) {
      const bytes = files.get(target)!;
      names.add(target);
      isolated.set(target, bytes);
      protectedFiles.set(target, bytes);
    }
    isolated.set("OFD.xml", isolatedEntry(documentPath));
    const graph = inspectArchiveParts(readSourceBase(new Uint8Array(), isolated));
    if (graph.reachability.disconnected.length || graph.references.some(edge => !edge.target)) {
      throw new Error("版本 " + id + " 清单与文档实际引用不一致。");
    }
    snapshots.push({ id, names, bytes: writeSourceArchive(isolated) });
  }

  // Isolate historical resources from main-document layout and resource checks.
  // Keep shared files and any genuinely unrelated members for the usual admission rules.
  const graph = inspectArchiveParts(readSourceBase(new Uint8Array(), current));
  for (const path of graph.reachability.disconnected) if (protectedFiles.has(path)) current.delete(path);
  return { current: writeSourceArchive(current), snapshots, restore, addedDocRoot: !direct };

  /** @param document - Selected document path. @returns Entry with a direct root and no version list. */
  function isolatedEntry(document: string): Uint8Array {
    const location = "/" + escapeAnnotationText(document);
    const name = ofdElementName(body);
    const value = direct ? "" : `<${name("DocRoot")}>${location}</${name("DocRoot", false)}>`;
    const edits = [{ start: list!.outerStart, end: list!.outerEnd, value }];
    if (direct && document !== main) edits.push({ start: direct.contentAt, end: direct.closeAt, value: location });
    return encoder.encode(applySourceEdits(entry.text, edits));
  }

  /** @param bytes - Validated current document. @returns Restored package after checking every protected file. */
  function restore(bytes: Uint8Array): Uint8Array {
    const output = new Map(readSourceArchive(bytes, {}));
    for (const [name, data] of protectedFiles) {
      const existing = output.get(name);
      if (existing && !equal(existing, data)) throw new Error("归档改写将改变历史版本共用的文件 " + name);
      output.set(name, data);
    }
    const xml = parseSourceXml(output.get("OFD.xml")!, "OFD.xml");
    const target = sourceChild(xml.root, "DocBody")!;
    const location = sourceChild(target, "DocRoot")?.text.trim();
    if (!location || resolveSourceLocation("OFD.xml", location) !== main || sourceChild(target, "Versions")) {
      throw new Error("归档副本的主入口与版本信息不一致。");
    }
    const at = sourceChild(target, "Signatures")?.outerStart ?? target.closeAt;
    output.set("OFD.xml", encoder.encode(applySourceEdits(xml.text, [{ start: at, end: at, value: entry.text.slice(list!.outerStart, list!.outerEnd) }])));
    const result = writeSourceArchive(output), reopened = readSourceArchive(result, {});
    for (const [name, data] of protectedFiles) if (!equal(reopened.get(name), data)) throw new Error("历史文件回读不一致。");
    return result;
  }
}

/** @param actual - Read-back bytes. @param original - Original version file. @returns Byte equality. */
function equal(actual: Uint8Array | undefined, original: Uint8Array): boolean {
  return !!actual && actual.length === original.length && original.every((byte, i) => actual[i] === byte);
}
