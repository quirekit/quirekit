import type { inspectArchiveParts } from "../../archive-check/references";
import type { SourceBase } from "../../model/types";
import type { SourceEdit } from "../../xml/types";
import type { OFDArchiveStructureChange, OFDArchiveStructureBlocker } from "../types";

/** Changes planned against a single, immutable saved revision. */
export interface StaticPlan {
  /** Original source graph. */
  readonly base: SourceBase;
  /** All known standard XML members and their references. */
  readonly graph: ReturnType<typeof inspectArchiveParts>;
  /** Sole document entry. */
  readonly documentPath: string;
  /** Lexical edits in the input coordinates of each part. */
  readonly edits: Map<string, SourceEdit[]>;
  /** New and revised package payloads. */
  readonly writes: Map<string, Uint8Array>;
  /** Obsolete signature members. */
  readonly removed: Set<string>;
  /** Per-page annotation XML, ordered from links to stamps. */
  readonly additions: Map<string, string[]>;
  /** Original Sign evidence by ID. A null entry keeps the active reference during explicit retention. */
  readonly references: Map<string, {
    /** Serialized historical fields for a retained annotation. */
    readonly parameters: string;
    /** Files that cannot supply a reliable annotation or page mapping. */
    readonly changed: ReadonlySet<string>;
  } | null>;
  /** Report of applied rules. */
  readonly changes: OFDArchiveStructureChange[];
  /** Reasons to discard all pending work. */
  readonly blockers: OFDArchiveStructureBlocker[];
  /** IDs of image drawings created from decoded producer effects, independent of source scans. */
  readonly extensionImageIds: Set<string>;
  /** Current high watermark for resource, graphic and annotation IDs. */
  maximum: number;
}
