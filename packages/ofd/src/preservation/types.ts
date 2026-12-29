import type { OFDBox, OFDMatrix, OFDTextCode } from "../model/types";
import type { OFDStructureChange } from "./structure/types";

/** Drawing objects indexed by the preservation reader. */
export type OFDSourceObjectKind = "TextObject" | "PathObject" | "ImageObject" | "CompositeObject";

/** One existing drawing object and its immutable source identity. */
export interface OFDSourceObject {
  /** Opaque identity stable across snapshots of the same source. */
  readonly key: string;
  /** Original OFD object ID. */
  readonly id: string;
  /** Standard drawing element name. */
  readonly kind: OFDSourceObjectKind;
  /** Owning document entry. */
  readonly documentPath: string;
  /** Owning page content entry. */
  readonly pagePath: string;
  /** Owning page ID. */
  readonly pageId: string;
  /** Current boundary in OFD millimetres. */
  readonly boundary: OFDBox;
  /** Effective local affine matrix, including the identity default. */
  readonly ctm: OFDMatrix;
  /** Whether this reader can safely change the boundary. */
  readonly editable: boolean;
  /** Reasons preventing content edits. */
  readonly restrictions: readonly string[];
  /** Whether boundary and local matrix can be changed together. */
  readonly transformable: boolean;
  /** Reasons preventing geometry changes beyond translation. */
  readonly transformRestrictions: readonly string[];
  /** Positioned text metadata when this is a TextObject. */
  readonly text?: OFDSourceText;
}

/** Existing positioned text and its replacement capability. */
export interface OFDSourceText {
  /** Declared cardinal reading direction, omitted for the horizontal default. */
  readonly readDirection?: number;
  /** Declared cardinal glyph rotation, omitted for the upright default. */
  readonly charDirection?: number;
  /** Validated page-space rectangular clip supporting text reflow with a rebased origin. */
  readonly reflowClip?: OFDBox;
  /** Normalized drawing attributes and paint children for conservative editing bindings. */
  readonly appearance?: string;
  /** Original resource reference, when declared. */
  readonly fontId: string | undefined;
  /** Font size in millimetres, when valid. */
  readonly size: number | undefined;
  /** Resolved local positions for the original sequence of TextCode elements. */
  readonly codes: readonly OFDTextCode[];
  /** Complete one-to-one CGTransform glyph IDs aligned with Unicode scalars. */
  readonly glyphs?: readonly number[];
  /** Only TextCode X/Y may change when valid partial glyph mappings must stay intact. */
  readonly originOnly?: boolean;
  /** Whether explicit positioned runs can be replaced. */
  readonly editable: boolean;
  /** Reasons preventing text changes. */
  readonly restrictions: readonly string[];
}

/** One page in original document order. */
export interface OFDSourcePage {
  /** Page ID within its document. */
  readonly id: string;
  /** Main document package path. */
  readonly documentPath: string;
  /** Page content package path. */
  readonly path: string;
}

/** Source selection and bounded unpacking options for externally supplied archives. */
export interface OFDSourceOptions {
  /** Read a specific Version ID from OFD.xml without changing the package default. */
  readonly versionId?: string;
  /** Maximum compressed input bytes; defaults to 100 MiB. */
  readonly maxArchiveBytes?: number;
  /** Maximum entry count; defaults to 20,000. */
  readonly maxEntries?: number;
  /** Maximum uncompressed bytes per entry; defaults to 100 MiB. */
  readonly maxEntryBytes?: number;
  /** Maximum total uncompressed bytes; defaults to 500 MiB. */
  readonly maxTotalEntryBytes?: number;
}

/** One immutable boundary assignment in a format transaction. */
export interface OFDBoundaryChange {
  /** Stable source object identity. */
  readonly key: string;
  /** Complete replacement boundary in millimetres. */
  readonly boundary: OFDBox;
}

/** Format-owned boundary assignment used by generic editor transactions. */
export interface OFDSetBoundaryChange extends OFDBoundaryChange {
  /** Stable format operation discriminator. */
  readonly type: "set-boundary";
}

/** Atomic replacement of the boundary and effective local transformation. */
export interface OFDSetGeometryChange extends OFDBoundaryChange {
  /** Format operation discriminator. */
  readonly type: "set-geometry";
  /** Complete local affine transformation. */
  readonly ctm: OFDMatrix;
}

/** Replacement of one existing explicitly positioned TextCode. */
export interface OFDSetTextCodeChange {
  /** Format operation discriminator. */
  readonly type: "set-text-code";
  /** Source TextObject identity. */
  readonly key: string;
  /** Zero-based existing TextCode index. */
  readonly index: number;
  /** Complete Unicode content and local positioning. */
  readonly code: OFDTextCode;
  /** Replacement scalar-aligned glyph IDs, required when changing mapped text. */
  readonly glyphs?: readonly number[];
  /** Optional standard reading direction of a single-run text object. */
  readonly readDirection?: 0 | 90 | 180 | 270;
}

/** Supported format operations; interpretation and preservation remain format-owned. */
export type OFDSourceFieldChange =
  | OFDSetBoundaryChange
  | OFDSetGeometryChange
  | OFDSetTextCodeChange;

/** All format-owned field and structure mutations. */
export type OFDSourceChange = OFDSourceFieldChange | OFDStructureChange;

/** Observable signature state; this reader does not perform cryptographic verification. */
export type OFDSourceSignatureStatus = "absent" | "present-unverified";

/** Minimal persistence plan relative to the originally opened bytes. */
export interface OFDSourceSavePlan {
  /** Whether there are net content changes. */
  readonly modified: boolean;
  /** Changed package entry paths in deterministic order. */
  readonly changedEntries: readonly string[];
  /** Changed source object identities. */
  readonly changedObjects: readonly string[];
  /** Signature presence without a validity claim. */
  readonly signatureStatus: OFDSourceSignatureStatus;
}
