import { copySourceArchive, readSourceArchive } from "../archive";
import { findEncryptedSourceArchiveMember } from "../archive-directory";
import { archiveEnvelopeBlockers } from "../archive-normalize/admission";
import { readSourceBase } from "../model/read";
import { inspectArchiveParts } from "./references";

/**
 * Enumerate the actual structural closure without normalizing, dropping or rewriting any member.
 * @param input - Received file bytes.
 * @returns Owned payloads and required XSD parts for an independent reader.
 */
export function readOFDArchiveInventory(input: Uint8Array) {
  const bytes = copySourceArchive(input, {});
  if (findEncryptedSourceArchiveMember(bytes)) throw new Error("6.16 ZIP 条目已加密。");
  const entries = readSourceArchive(bytes, {});
  const protection = archiveEnvelopeBlockers(entries);
  const graph = inspectArchiveParts(readSourceBase(bytes, entries));
  return { entries, protection, paths: [...graph.reachability.structural] };
}
