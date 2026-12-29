/** Durable origin of one tracked revision. */
export type WordRevisionOrigin = "human" | "ai" | "import";

/** Content put in or taken away, written as `w:ins` and `w:del`. */
export type WordRevisionSegmentKind =
  | "content-insertion"
  | "content-deletion";

/**
 * Whole-node operations owned by the shared declared-node carrier. A shell revision changes only a content control's
 * shell: deciding it removes or keeps the control while its content stays (§17.13.5.4–.7).
 */
export type WordNodeRevisionKind = "node-insertion" | "node-deletion" | "shell-insertion" | "shell-deletion";

/** Former values a table, a row or a cell keeps (§17.13.5.33 to §17.13.5.38, §17.13.5.1). */
export type WordNodePropertyRevisionKind =
  | "table-properties"
  | "table-grid"
  | "row-properties"
  | "row-table-property-exceptions"
  | "cell-properties"
  | "cell-merge";

/** Former properties of one section, `w:sectPrChange` (§17.13.5.32). */
export type WordSectionPropertyRevisionKind = "section-properties";

/** Revision carrier categories that participate in imported identity. */
export type WordRevisionIdentityKind =
  | WordRevisionSegmentKind
  | WordNodeRevisionKind
  | "paragraph-mark-insertion"
  | "paragraph-mark-deletion"
  | "paragraph-mark-formatting"
  | "paragraph-properties"
  | "run-formatting"
  | "style-definition"
  | WordSectionPropertyRevisionKind
  | "document-resource"
  | WordNodePropertyRevisionKind;

/** Preserved move side imported from an OOXML revision wrapper. */
export type WordRevisionMove = "from" | "to";

/** Stable identity shared by every storage segment in one logical revision. */
export interface WordRevisionIdentity {
  /** QuireKit-owned logical identity that is never derived from document position. */
  readonly changeId: string;
  /** Producer `w:id`, retained only as source and export metadata. */
  readonly sourceId: string | null;
  /** Stable reviewer identity used independently from the display name. */
  readonly reviewerId: string;
  /** Reviewer display name and OOXML author projection. */
  readonly reviewerName: string;
  /** Source or authored timestamp, or null when the producer omitted it. */
  readonly createdAt: string | null;
  /** Human, AI, or imported origin of the durable revision. */
  readonly origin: WordRevisionOrigin;
  /** Optional AI execution that materialized the revision. */
  readonly aiExecutionId: string | null;
  /** Optional AI patch operation that materialized the revision. */
  readonly aiOperationId: string | null;
}

/** Canonical attributes stored on one inline Word revision mark. */
export interface WordRevisionAttrs extends WordRevisionIdentity {
  /** Content insertion or deletion represented by this segment. */
  readonly kind: WordRevisionSegmentKind;
  /** Which side of a move the content is, written as `w:moveFrom` or `w:moveTo`. */
  readonly move: WordRevisionMove | null;
  /** Name Word gives both sides of one move (`w:name` of its range markers), when the source carried one. */
  readonly moveName?: string | null | undefined;
  /** UTC timestamp Word records beside the local `w:date` (`w16du:dateUtc`), when the source had one. */
  readonly createdAtUtc?: string | null | undefined;
  /** Pending insertion the deleted text belongs to, as OOXML nests `w:del` in `w:ins`; rejecting the deletion leaves it. */
  readonly insertion?: WordRevisionAttrs | null | undefined;
}
