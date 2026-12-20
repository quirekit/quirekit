import { readSourceArchive, writeSourceArchive } from "../../archive";
import { archiveEnvelopeBlockers } from "../../archive-normalize/admission";
import { readSourceBase } from "../../model/read";
import { sourceChild } from "../../xml/parse";
import { readSourceAnnotationIndex } from "./read";
import type { OFDOwnedAnnotation } from "./types";
import { setSourceOwnedAnnotations } from "./write";

/**
 * Build a private append-only management candidate. Callers must audit the input and result before delivery.
 * @param bytes - Received OFD-A.
 * @param annotations - Fixed management appearances, no custom rendering parameters.
 * @returns A distinct package retaining the original annotations and body.
 */
export function appendOFDManagementCandidate(bytes: Uint8Array, annotations: readonly OFDOwnedAnnotation[]): Uint8Array {
  const entries = readSourceArchive(bytes, {}), base = readSourceBase(bytes, entries);
  const body = sourceChild(base.xml.get("OFD.xml")!.root, "DocBody")!;
  const path = base.pages[0]?.documentPath;
  if (!path || !annotations.length || base.documents.size !== 1 || base.documentType !== "OFD-A"
    || base.signatureStatus !== "absent" || sourceChild(body, "Versions") || sourceChild(body, "Signatures")
    || sourceChild(base.xml.get(path)!.root, "Permissions") || archiveEnvelopeBlockers(entries).length
    || annotations.some(item => !item.visible || !item.print || item.parameters || !item.fills.length
      || (item.type !== "Path" && item.type !== "Stamp"))) throw new Error("归档副本不支持本次管理附加。");

  const index = readSourceAnnotationIndex(base, entries, path);
  const candidate = new Map(entries);
  setSourceOwnedAnnotations(base, { type: "set-owned-annotations", documentPath: path,
    subtype: "ArchiveManagement", annotations }, candidate, true);
  const result = writeSourceArchive(candidate), restored = readSourceArchive(result, {});
  for (const [name, original] of entries) {
    if (name === path || name === index?.path) continue;
    const current = restored.get(name);
    if (!current || current.length !== original.length || original.some((byte, i) => current[i] !== byte)) {
      throw new Error("管理注释不得改写已有正文、资源及注释文件。");
    }
  }
  return result;
}
