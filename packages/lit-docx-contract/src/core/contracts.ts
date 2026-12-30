/** Model-independent LitAST mark exposed at the public conversion boundary. */
export interface LitAstMark {
  /** Stable semantic mark type. */
  readonly type: string;
  /** Optional JSON-safe semantic attributes. */
  readonly attrs?: Readonly<Record<string, unknown>> | undefined;
}

/** Model-independent LitAST node exposed at the public conversion boundary. */
export interface LitAstNode {
  /** Stable semantic node type. */
  readonly type: string;
  /** Optional nested semantic children in document order. */
  readonly children?: readonly LitAstNode[] | undefined;
  /** Optional JSON-safe semantic attributes. */
  readonly attrs?: Readonly<Record<string, unknown>> | undefined;
  /** Optional inline marks. */
  readonly marks?: readonly LitAstMark[] | undefined;
  /** Optional text value for text nodes. */
  readonly text?: string | undefined;
  /** Optional preserved XML fragment governed by the conversion loss policy. */
  readonly rawXml?: string | undefined;
  /** Optional JSON-safe parser and package metadata. */
  readonly meta?: Readonly<Record<string, unknown>> | undefined;
}

/** Table-family property-history owners represented by semantic LitAST. */
export type LitAstTablePropertyRevisionKind =
  | "table-properties"
  | "table-grid"
  | "row-properties"
  | "row-table-property-exceptions"
  | "cell-properties";

/** One reversible table-family property snapshot parsed from OOXML. */
export interface LitAstTablePropertyRevision {
  /** Property container that owns the revision. */
  readonly kind: LitAstTablePropertyRevisionKind;
  /** Producer `w:id`; semantic parsing rejects a missing identifier. */
  readonly sourceId: string;
  /** Producer `w:author`, or null for markup-only grid revisions. */
  readonly reviewerName: string | null;
  /** Producer `w:date`, or null when omitted or unsupported by the carrier. */
  readonly createdAt: string | null;
  /** Complete modeled prior direct properties nested inside the change envelope. */
  readonly previousProperties: Readonly<Record<string, unknown>>;
}

/** Row-structure revision directions represented by semantic LitAST. */
export type LitAstTableRowStructuralRevisionKind =
  | "row-insertion"
  | "row-deletion";

/** One complete tracked row action parsed from row and cell OOXML markers. */
export interface LitAstTableRowStructuralRevision {
  /** Whether the current row is pending insertion or deletion. */
  readonly kind: LitAstTableRowStructuralRevisionKind;
  /** Producer `w:id` shared by the row marker and every cell marker. */
  readonly sourceId: string;
  /** Producer `w:author` shared by the complete marker set. */
  readonly reviewerName: string;
  /** Producer `w:date`, or null when omitted on every member. */
  readonly createdAt: string | null;
  /** Number of explicit cells whose matching marker completed the atomic set. */
  readonly cellCount: number;
  /** Pending `w:ins` written before the `w:del` of a deleted row that was itself inserted (ISO/IEC 29500-1 §17.13.5.17). */
  readonly insertion?: LitAstTableRowInsertionMarker | undefined;
}

/** Identity of the pending insertion of a row that is also deleted. */
export interface LitAstTableRowInsertionMarker {
  /** Producer `w:id` of the `w:ins` marker. */
  readonly sourceId: string;
  /** Producer `w:author` of the `w:ins` marker. */
  readonly reviewerName: string;
  /** Producer `w:date` of the `w:ins` marker, or null when omitted. */
  readonly createdAt: string | null;
}

/** Cell-marker directions represented by semantic LitAST. */
export type LitAstTableCellStructuralRevisionKind =
  | "cell-insertion"
  | "cell-deletion"
  | "cell-merge";

/** One cell's own insertion or deletion, from its `w:cellIns` or `w:cellDel` (§17.13.5.5, §17.13.5.6). */
export interface LitAstTableCellInsertDeleteStructuralRevision {
  /** Whether the current cell is pending insertion or deletion. */
  readonly kind: "cell-insertion" | "cell-deletion";
  /** Producer `w:id`. */
  readonly sourceId: string;
  /** Producer `w:author`. */
  readonly reviewerName: string;
  /** Producer `w:date`, or null when omitted. */
  readonly createdAt: string | null;
  /**
   * Pending insertion a cell deletion sits on: Word writes its `w:cellIns` in the former properties of a `w:tcPrChange`,
   * as `w:tcPr` holds one cell mark only (§17.13.5.5, §17.13.5.6).
   */
  readonly insertion?: LitAstTableCellPendingInsertion;
}

/** Insertion of a cell that is now deleted. */
export interface LitAstTableCellPendingInsertion {
  /** `w:id` of the `w:cellIns`. */
  readonly sourceId: string;
  /** Its `w:author`. */
  readonly reviewerName: string;
  /** Its `w:date`, or null when omitted. */
  readonly createdAt: string | null;
  /** `w:id` of the `w:tcPrChange` holding it, when the file wrote one. */
  readonly carrierId?: string;
}

/** One role in a tracked vertical-merge chain. */
export type LitAstTableVerticalMergeRole = "restart" | "continue" | null;

/** One cell's own tracked vertical merge change, from its `w:cellMerge` (§17.13.5.3). */
export interface LitAstTableCellMergeStructuralRevision {
  /** Fixed vertical-merge structural operation. */
  readonly kind: "cell-merge";
  /** Producer `w:id`. */
  readonly sourceId: string;
  /** Producer `w:author`. */
  readonly reviewerName: string;
  /** Producer `w:date`, or null when omitted. */
  readonly createdAt: string | null;
  /** The cell's vertical merge now and before the change. */
  readonly merge: { readonly now: LitAstTableVerticalMergeRole; readonly before: LitAstTableVerticalMergeRole };
}

/** One cell's own insertion, deletion or vertical-merge change. */
export type LitAstTableCellStructuralRevision =
  | LitAstTableCellInsertDeleteStructuralRevision
  | LitAstTableCellMergeStructuralRevision;

/** OOXML document-protection editing modes from `ST_DocProtect`. */
export type LitAstDocumentProtectionEdit =
  | "comments"
  | "forms"
  | "none"
  | "readOnly"
  | "trackedChanges";

/** Complete modeled `w:documentProtection` attribute set. */
export interface LitAstDocumentProtection {
  /** Restriction mode applied when enforcement is enabled. */
  readonly edit?: LitAstDocumentProtectionEdit | undefined;
  /** Whether formatting changes are restricted. */
  readonly formatting?: boolean | undefined;
  /** Whether the declared protection policy is active. */
  readonly enforcement?: boolean | undefined;
  /** Named hash algorithm used by modern producers. */
  readonly algorithmName?: string | undefined;
  /** Password-verifier hash encoded by the producer. */
  readonly hash?: string | undefined;
  /** Password-verifier salt encoded by the producer. */
  readonly salt?: string | undefined;
  /** Number of password-verifier hashing iterations. */
  readonly cryptSpinCount?: number | undefined;
  /** Extended algorithm identifier. */
  readonly algIdExt?: string | undefined;
  /** Producer associated with the extended algorithm identifier. */
  readonly algIdExtSource?: string | undefined;
  /** Cryptographic algorithm class. */
  readonly cryptAlgorithmClass?: string | undefined;
  /** Numeric cryptographic algorithm identifier. */
  readonly cryptAlgorithmSid?: number | undefined;
  /** Cryptographic algorithm type. */
  readonly cryptAlgorithmType?: string | undefined;
  /** Named cryptographic provider. */
  readonly cryptProvider?: string | undefined;
  /** Cryptographic provider type. */
  readonly cryptProviderType?: string | undefined;
  /** Extended cryptographic provider type identifier. */
  readonly cryptProviderTypeExt?: string | undefined;
  /** Producer associated with the extended provider type. */
  readonly cryptProviderTypeExtSource?: string | undefined;
}

/** Model-independent document settings preserved by LitAST. */
export interface LitAstDocumentSettings {
  /** Whether ordinary spaces at a line end participate in wrapping. */
  readonly wrapTrailSpaces?: boolean | undefined;
  /** Whether a text underline covers trailing spaces (`w:ulTrailSpace`). */
  readonly ulTrailSpace?: boolean | undefined;
  /** Explicit document character-spacing mode used for East Asian text. */
  readonly characterSpacingControl?: "doNotCompress" | "compressPunctuation" | "compressPunctuationAndJapaneseKana" | undefined;
  /** Whether adjacent full-width marks keep their full widths (`w:noPunctuationKerning`). */
  readonly noPunctuationKerning?: boolean | undefined;
  /** Whether spaces beside East Asian text are half an em wide (`w:balanceSingleByteDoubleByteWidth`). */
  readonly balanceSingleByteDoubleByteWidth?: boolean | undefined;
  /** Whether justified soft-break lines retain natural spacing. */
  readonly doNotExpandShiftReturn?: boolean | undefined;
  /** Whether a paragraph mark after a page break moves to the next page (`w:splitPgBreakAndParaMark`). */
  readonly splitPgBreakAndParaMark?: boolean | undefined;
  /** Whether paragraphs in table cells also follow the section line grid (`w:adjustLineHeightInTable`). */
  readonly adjustLineHeightInTable?: boolean | undefined;
  /** Whether lines leave out the gap fonts ask for between lines (`w:noLeading`). */
  readonly noLeading?: boolean | undefined;
  /** Word version whose layout the document asks for (`w:compatSetting` `compatibilityMode`); read-only, kept by the settings part. */
  readonly compatibilityMode?: number | undefined;
  /** Where endnotes collect (`w:endnotePr/w:pos` of the settings part), which Word reads only there. */
  readonly endnotePosition?: "sectEnd" | "docEnd" | undefined;
  /** Whether subsequent document edits should be recorded as revisions. */
  readonly trackRevisions?: boolean | undefined;
  /** Revision categories selected for display, or null when explicitly cleared. */
  readonly revisionView?: LitAstRevisionView | null | undefined;
  /** Whether move operations must be tracked as ordinary insertions/deletions. */
  readonly doNotTrackMoves?: boolean | undefined;
  /** Whether formatting-only edits must remain outside tracked revisions. */
  readonly doNotTrackFormatting?: boolean | undefined;
  /** Whether facing pages use mirrored inside/outside margins. */
  readonly mirrorMargins?: boolean | undefined;
  /** Whether every section places its binding gutter above the top margin. */
  readonly gutterAtTop?: boolean | undefined;
  /** Whether distinct even-page header/footer variants are enabled. */
  readonly evenAndOddHeaders?: boolean | undefined;
  /** Canonical document-protection policy, or null when explicitly cleared. */
  readonly documentProtection?: LitAstDocumentProtection | null | undefined;
  /** Other JSON-safe document settings. */
  readonly [name: string]: unknown;
}

/** Modeled visibility switches from the WordprocessingML revision view. */
export interface LitAstRevisionView {
  /** Whether revision markup is visible. */
  readonly markup?: boolean | undefined;
  /** Whether comment markup is visible. */
  readonly comments?: boolean | undefined;
  /** Whether insertion and deletion markup is visible. */
  readonly insertionsAndDeletions?: boolean | undefined;
  /** Whether formatting revision markup is visible. */
  readonly formatting?: boolean | undefined;
  /** Whether ink annotation markup is visible. */
  readonly inkAnnotations?: boolean | undefined;
}

/** Model-independent metadata carried by a LitAST document root. */
export interface LitAstDocumentMetadata {
  /** Parsed or authored document settings. */
  readonly settings?: LitAstDocumentSettings | undefined;
  /** Other JSON-safe package metadata. */
  readonly [name: string]: unknown;
}

/** Canonical LitAST document root. */
export interface LitAstDocumentNode extends LitAstNode {
  /** Fixed document discriminator. */
  readonly type: "document";
  /** Document-level settings and package metadata. */
  readonly meta?: LitAstDocumentMetadata | undefined;
}

/** Canonical LitAST section node. */
export interface LitAstSectionNode extends LitAstNode {
  /** Fixed section discriminator. */
  readonly type: "section";
}

/** Header/footer variant represented by LitAST story nodes. */
export type LitAstHeaderFooterVariant = "default" | "first" | "even";

/** Canonical LitAST header story node. */
export interface LitAstHeaderNode extends LitAstNode {
  /** Fixed header discriminator. */
  readonly type: "header";
  /** Story variant and optional adapter-owned stable identity. */
  readonly attrs: Readonly<Record<string, unknown>> & {
    /** Header story variant. */
    readonly headerType: LitAstHeaderFooterVariant;
    /** Optional adapter-owned stable story identity. */
    readonly storyId?: string | undefined;
  };
}

/** Canonical LitAST footer story node. */
export interface LitAstFooterNode extends LitAstNode {
  /** Fixed footer discriminator. */
  readonly type: "footer";
  /** Story variant and optional adapter-owned stable identity. */
  readonly attrs: Readonly<Record<string, unknown>> & {
    /** Footer story variant. */
    readonly footerType: LitAstHeaderFooterVariant;
    /** Optional adapter-owned stable story identity. */
    readonly storyId?: string | undefined;
  };
}

/** Canonical LitAST text-box node. */
export interface LitAstTextBoxNode extends LitAstNode {
  /** Fixed text-box discriminator. */
  readonly type: "textBox";
  /** Optional rich block content. */
  readonly children?: readonly LitAstNode[] | undefined;
  /** Optional logical chain; only its first frame owns author content. */
  readonly attrs?: Readonly<Record<string, unknown>> & {
    /** Shared flow identity and this frame's order, without cached pagination fragments. */
    readonly textBoxLink?: import('./textbox/types.js').LitAstTextBoxLink | undefined;
  };
}

/** Normalized Picture source rectangle expressed as edge fractions. */
export interface LitAstImageSourceCrop {
  /** Positive top inset or negative top outset. */
  readonly top: number;
  /** Positive right inset or negative right outset. */
  readonly right: number;
  /** Positive bottom inset or negative bottom outset. */
  readonly bottom: number;
  /** Positive left inset or negative left outset. */
  readonly left: number;
}

/** Picture-local transform and aspect-lock intent. */
export interface LitAstImagePictureTransform {
  /** Clockwise rotation in degrees. */
  readonly rotation: number;
  /** Whether the Picture is mirrored across its vertical axis. */
  readonly flipHorizontal: boolean;
  /** Whether the Picture is mirrored across its horizontal axis. */
  readonly flipVertical: boolean;
  /** Whether Picture manipulation preserves its authored aspect ratio. */
  readonly lockAspectRatio: boolean;
}

/** Solid or absent paint of a Picture fill or line. */
export interface LitAstImagePaint {
  /** Whether the paint is absent or one solid color. */
  readonly kind: "none" | "solid";
  /** `#RRGGBB` color, or null when absent. */
  readonly color: string | null;
  /** Opacity from zero through one. */
  readonly opacity: number;
}

/** Line drawn around a Picture, entirely outside its frame in Word. */
export interface LitAstImageOutline extends LitAstImagePaint {
  /** Line width in CSS pixels. */
  readonly width: number;
  /** Dash preset. */
  readonly dash: "solid" | "dot" | "dash" | "dash-dot" | "long-dash" | "long-dash-dot" | "long-dash-dot-dot"
    | "system-dot" | "system-dash" | "system-dash-dot" | "system-dash-dot-dot";
}

/** Picture fill behind the image and line around it, from `pic:spPr`. */
export interface LitAstImagePictureAppearance {
  /** Fill painted behind the image within its frame. */
  readonly fill: LitAstImagePaint;
  /** Line painted around the frame. */
  readonly stroke: LitAstImageOutline;
}

/** Semantic click hyperlink carried by one Picture. */
export interface LitAstImageClickHyperlink {
  /** HTTP(S) URL or local bookmark with its leading hash. */
  readonly href: string;
  /** Optional user-visible hover tooltip. */
  readonly tooltip: string | null;
}

/** Word online video carried by a Picture whose image is the poster frame. */
export interface LitAstImageWebVideo {
  /** Embedded player HTML as stored in `wp15:webVideoPr/@embeddedHtml`; data only, never executed. */
  readonly embeddedHtml: string;
  /** Player width in pixels; 0 when the source omitted it. */
  readonly width: number;
  /** Player height in pixels; 0 when the source omitted it. */
  readonly height: number;
}

/** Semantic movement policy derived from an image's two positioning references. */
export type LitAstImageAnchorMovement = "move-with-text" | "fixed-on-page";

/** Public semantic attributes carried by one LitAST image. */
export interface LitAstImageAttrs {
  /** Other JSON-safe image source, geometry, placement, or producer metadata. */
  readonly [name: string]: unknown;
  /** Complete normalized crop, null for malformed source evidence, or absent in compatible runtimes. */
  readonly sourceCrop?: LitAstImageSourceCrop | null | undefined;
  /** Complete Picture transform, null for malformed source evidence, or absent in compatible runtimes. */
  readonly pictureTransform?: LitAstImagePictureTransform | null | undefined;
  /** Picture fill and line; absent for a frameless Picture. */
  readonly pictureAppearance?: LitAstImagePictureAppearance | undefined;
  /** Reconciled Picture click hyperlink, null for conflicting source evidence. */
  readonly clickHyperlink?: LitAstImageClickHyperlink | null | undefined;
  /** Semantic anchored movement; fixed placement requires two page-relative positions. */
  readonly anchorMovement?: LitAstImageAnchorMovement | undefined;
  /** Word online video played in place of the Picture; absent for an ordinary image. */
  readonly webVideo?: LitAstImageWebVideo | undefined;
}

/** Canonical LitAST image node. */
export interface LitAstImageNode extends LitAstNode {
  /** Fixed image discriminator. */
  readonly type: "image";
  /** Source, authored geometry, placement, and producer metadata. */
  readonly attrs: LitAstImageAttrs;
  /** Images are leaf nodes and never own rich content. */
  readonly children?: undefined;
}
