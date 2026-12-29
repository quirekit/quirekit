import type { SourceEdit, SourceElement } from "../xml/types";
import type { OFDSignatureVerification } from "../../security/verification/types";
import type { OFDSceneDocument } from "../../scene/types";

/** Evidence from the same input snapshot for staging static content. This does not certify or release a document. */
export interface OFDArchiveProjection {
  /** Rebuild page references after this subordinate source is appended to its final page tree. */
  readonly forAppend?: boolean;
  /** Host-confirmed ICC data for a device color space without an embedded profile. */
  readonly resolveColorProfile?: (input: {
    /** Current resource ID. */
    readonly id: string;
    /** Resource declaration path after structural normalization. */
    readonly path: string;
    /** Actual component model. */
    readonly type: "GRAY" | "RGB" | "CMYK";
  }) => Uint8Array | undefined;
  /** Other independently normalized document roots to append in original order. */
  readonly documents?: readonly OFDArchiveStructureResult[];
  /** Ordered conversions or externalizations, with an inert summary to retain in the file. */
  readonly attachments?: {
    /** Original list entries to replace with appended pages or move out. */
    readonly items: readonly OFDArchiveAttachmentChange[];
    /** In-document manifest covering all replaced files. */
    readonly summary: string;
  };
  /** Resolve a supported producer's visual effect as static paint in page coordinates. */
  readonly resolveExtension?: (input: import("./extensions/types").OFDArchiveExtension) =>
    readonly import("./extensions/types").OFDArchivePaint[] | undefined;
  /** Source object identities whose direct paint participates in semantic bindings. */
  readonly boundPaint?: ReadonlySet<string>;
  /** Self-contained business payloads whose schema and internal references have been checked by the caller. */
  readonly selfContainedData?: ReadonlySet<string>;
  /** Original signature list in order, freshly verified by the archive orchestrator. */
  readonly signatures: readonly OFDSignatureVerification[];
  /** Signature description paths whose referenced files could not be checked with the original digest algorithm. */
  readonly uncheckedReferences?: ReadonlySet<string>;
  /** Stage active signature records for separate final verification by the archive orchestrator. */
  readonly retainSignatures?: boolean;
  /** Exact original page appearances for visible stamps. */
  readonly signedScene?: OFDSceneDocument | undefined;
  /** Stage missing named stamp faces for mandatory host binding and glyph checks before release. */
  readonly deferStampFontBinding?: boolean;
}

/** An original attachment transferred to static pages or to a companion file. */
export interface OFDArchiveAttachmentChange {
  /** Zero-based position in the current attachment index. */
  readonly index: number;
  /** Exact attachment identifier before rewriting the index. */
  readonly id: string;
  /** Resolved original member. */
  readonly path: string;
  /** Newly painted extension images in the attachment's own ID space. */
  readonly extensionImageIds?: ReadonlySet<string>;
  /** Checked, independently owned ordinary OFD entries, absent for externalized attachments. */
  readonly pages?: ReadonlyMap<string, Uint8Array>;
}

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
  /** Generated image IDs whose role was established while decoding a visual extension. */
  readonly extensionImageIds?: ReadonlySet<string>;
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
  /** Drawings bound to their exact style in the current XML snapshot. */
  readonly boundPaint?: ReadonlySet<SourceElement>;
  /** Normalized package path shared by the evidence entries. */
  readonly path: string;
  /** Original lexical source, shared by color reordering and final replacement. */
  readonly source: string;
  /** Non-overlapping replacements in original XML coordinates. */
  readonly edits: SourceEdit[];
  /** Shared list of completed adjustments. */
  readonly changes: OFDArchiveStructureChange[];
  /** Shared list of conditions requiring further processing. */
  readonly blockers: OFDArchiveStructureBlocker[];
}
