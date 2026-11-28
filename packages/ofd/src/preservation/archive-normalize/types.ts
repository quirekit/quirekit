import type { SourceEdit } from "../xml/types";

/** One structural adjustment made to an independent archive candidate. */
export interface OFDArchiveStructureChange {
  /** Standard clause governing the change. */
  readonly clause: string;
  /** Package member where the change was made. */
  readonly path: string;
  /** Explanation for an archive report. */
  readonly message: string;
}

/** A condition that requires further processing or evidence before the candidate can be archived. */
export interface OFDArchiveStructureBlocker {
  /** Standard clause or source constraint requiring attention. */
  readonly clause: string;
  /** Package member or unresolved reference that needs attention. */
  readonly path: string;
  /** Explanation for an archive report. */
  readonly message: string;
}

/** Independent entry payloads and evidence for the archive orchestrator. */
export interface OFDArchiveStructureResult {
  /** Entry payloads with an ordinary OFD root for admitted inputs. Admission failures return the original payloads. */
  readonly entries: ReadonlyMap<string, Uint8Array>;
  /** Prospective OFD-A root payload when structural blockers are empty, otherwise a copy of the candidate root. */
  readonly archiveEntry: Uint8Array;
  /** Standard XML members reachable from the candidate root, irrespective of filename suffix. */
  readonly structuralPaths: readonly string[];
  /** Applied structural adjustments. */
  readonly changes: readonly OFDArchiveStructureChange[];
  /** Reasons to halt before declaring an archive, in discovery order. */
  readonly blockers: readonly OFDArchiveStructureBlocker[];
}

/** Lexical edits and report evidence accumulated for one package part. */
export interface ArchivePartEdits {
  /** Normalized package path shared by the evidence entries. */
  readonly path: string;
  /** Non-overlapping replacements in original XML coordinates. */
  readonly edits: SourceEdit[];
  /** Shared list of completed adjustments. */
  readonly changes: OFDArchiveStructureChange[];
  /** Shared list of conditions requiring further processing. */
  readonly blockers: OFDArchiveStructureBlocker[];
}
