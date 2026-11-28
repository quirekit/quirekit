import { readSourceArchive, writeSourceArchive } from "../../preservation/archive";
import { readArchiveMembers } from "../../preservation/archive-directory";
import { firstPageParts } from "./first-page";

/** Canonical locations of document-wide medical structures. */
export const medicalDocument = "Doc_0/Document.xml";
export const medicalAnnotations = "Doc_0/Annots/Annotations.xml";
export const medicalAttachments = "Doc_0/Attachs/Attachments.xml";
export const medicalSignatures = "Doc_0/Signs/Signatures.xml";

/**
 * @param entries - Canonical medical payloads.
 * @returns A Deflate archive in network reading order.
 */
export function packMedical(entries: ReadonlyMap<string, Uint8Array>): Uint8Array {
  const ordered = new Map<string, Uint8Array>();
  for (const key of firstPageParts(entries, medicalDocument)) ordered.set(key, entries.get(key)!);
  for (const [key, value] of entries) if (!ordered.has(key)) ordered.set(key, value);
  return writeSourceArchive(ordered);
}

/**
 * @param bytes - Final signed package.
 * @returns Same uncompressed content with the streaming order restored.
 */
export function orderSignedMedical(bytes: Uint8Array): Uint8Array {
  return packMedical(readSourceArchive(bytes, {}));
}

/**
 * @param bytes - File under inspection.
 * @param entries - Its bounded decompressed members.
 * @returns Length of the independently readable ZIP prefix through the first page and its resources, or undefined if unordered.
 */
export function medicalFirstPageBytes(bytes: Uint8Array, entries: ReadonlyMap<string, Uint8Array>): number | undefined {
  const members = readArchiveMembers(bytes),
    early = firstPageParts(entries, medicalDocument);
  const offsets = early.map((key) => members.get(key)?.data ?? Infinity);
  const rest = [...members].filter(([key]) => !early.includes(key)).map(([, member]) => member.data);
  if (
    !members.size ||
    !offsets.every(Number.isFinite) ||
    offsets[0] !== Math.min(...offsets) ||
    Math.max(...offsets) >= Math.min(...rest)
  )
    return;
  return Math.max(
    ...early.map((path) => {
      const member = members.get(path)!;
      return member.data + member.compressed;
    })
  );
}
