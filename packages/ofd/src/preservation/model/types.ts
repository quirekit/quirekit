import type { OFDSourceObject, OFDSourcePage, OFDSourceSignatureStatus } from "../types";
import type { OFDBox, OFDMatrix, OFDTextCode } from "../../model/types";
import type { SourceAttribute, SourceElement, SourceXml } from "../xml/types";
import type { OFDSourceVersion } from "../versions/types";

/** Original object paired with the precise attribute span that may change. */
export interface IndexedSourceObject {
  /** Original immutable object metadata. */
  readonly object: OFDSourceObject;
  /** Boundary attribute location. */
  readonly attribute: SourceAttribute;
  /** Retained object element, including optional attribute insertion locations. */
  readonly element: SourceElement;
}

/** Net changes to individual fields of one original object. */
export interface SourceObjectChanges {
  /** Boundary override relative to the original source. */
  readonly boundary?: OFDBox;
  /** Matrix override relative to the original effective matrix. */
  readonly ctm?: OFDMatrix;
  /** Text run overrides, keyed by original TextCode index. */
  readonly textCodes?: ReadonlyMap<number, OFDTextCode>;
  /** Explicit reading angle of the original text object. */
  readonly readDirection?: number;
  /** Complete glyph-mapping override relative to the original object. */
  readonly glyphs?: readonly number[];
}

/** Immutable base shared by all revisions of one opened source. */
export interface SourceBase {
  /** Caller-selected Version ID, retained across read-only policy changes. */
  readonly versionId: string | undefined;
  /** Version inventories for the whole package. */
  readonly versions: readonly OFDSourceVersion[];
  /** Versions currently being displayed, excluding independently opened direct roots. */
  readonly selectedVersions: readonly OFDSourceVersion[];
  /** Invalid auxiliary history when the direct root is still usable. */
  readonly versionIssue: string | undefined;
  /** Root DocType declaration; its presence does not establish conformance. */
  readonly documentType: string | undefined;
  /** Document-level editing restrictions, including documents with no editable objects. */
  readonly documents: ReadonlyMap<string, readonly string[]>;
  /** Documents whose IDs failed validation and cannot identify the members of a stored group. */
  readonly invalidIdDocuments: ReadonlySet<string>;
  /** Copied complete original ZIP. */
  readonly original: Uint8Array;
  /** Uncompressed entries owned exclusively by this source. */
  readonly entries: ReadonlyMap<string, Uint8Array>;
  /** Referenced XML source indexes. */
  readonly xml: ReadonlyMap<string, SourceXml>;
  /** Objects keyed by source identity. */
  readonly objects: ReadonlyMap<string, IndexedSourceObject>;
  /** Page-local indexes retained only while XML, ownership and editing policy match. */
  readonly pageObjects: ReadonlyMap<string, readonly IndexedSourceObject[]>;
  /** Pages in document order. */
  readonly pages: readonly OFDSourcePage[];
  /** Presence of signatures without a validity assertion. */
  readonly signatureStatus: OFDSourceSignatureStatus;
  /** Whether editing a signed source was explicitly confirmed; the signatures themselves stay in the package. */
  readonly signaturesReleased: boolean;
}
