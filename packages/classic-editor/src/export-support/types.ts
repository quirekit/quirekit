import type { QuireEditor } from "@quirekit/core";
import type { QuirePageGeometry } from "@quirekit/layout/pagination";
import type { QuireTextMeasurer } from "@quirekit/layout/text";
import type { QuireDisplayList, QuireDocumentRange, QuireRect } from "@quirekit/renderer";
import type { QuireLayoutNode, QuireParagraphFormatting } from "@quirekit/view-engine";

/** Effective, format-neutral paragraph policies shared by layout and fixed-layout semantic adapters. */
export type ClassicEditorParagraphFormatting = Pick<QuireParagraphFormatting,
  "pagination" | "lineSpacing" | "snapToGrid" | "avoidPunctuationBreaks" | "autoSpacing" | "tabs" | "alignment" | "lineFit" | "frame">;

/** Resolved Classic policy for one fixed-layout export pass. */
export interface ClassicEditorFixedLayoutGeometry {
  /** Viewport seed used even when a Word document supplies its own page geometry. */
  readonly viewportRect: QuireRect;
  /** Explicit or generic geometry; omitted when the document owns Word geometry. */
  readonly pageGeometry?: QuirePageGeometry | undefined;
}

/** Inputs for one targetless, content-only Classic frame compilation. */
export interface BuildClassicEditorFixedLayoutFrameOptions {
  /** Host-provided system font contours for warped drawing text. */
  readonly wordArtOutline?: import("@quirekit/layout/block-flow").DrawingWarpInkSource | undefined;
  /** Canonical editor whose current document is compiled. */
  readonly editor: QuireEditor;
  /** Resolved Classic page and viewport policy. */
  readonly geometry: ClassicEditorFixedLayoutGeometry;
  /** Exact text measurement authority shared with the consuming encoder. */
  readonly textMeasurer: QuireTextMeasurer;
}

/** One immutable physical content page in a targetless Classic frame. */
export interface ClassicEditorFixedLayoutFramePage {
  /** Zero-based physical page index. */
  readonly pageIndex: number;
  /** Page rectangle in document-space CSS pixels. */
  readonly pageRect: QuireRect;
  /** The physical sheet contains no document range and continues the preceding page's end position. */
  readonly emptyContinuation?: true;
  /** Source position of the terminal section whose bottom region fits this sheet. */
  readonly terminalSectionPosition?: number;
  /** Whole paragraphs suppressed by the active page model on a terminal sheet after padding. */
  readonly omittedBandRanges?: readonly QuireDocumentRange[];
  /** Body (content) rectangle of this page in document-space CSS pixels, when layout reports it. */
  readonly bodyRect?: QuireRect;
  /** Persistent content commands, excluding caret and overlay presentation. */
  readonly contentDisplayList: QuireDisplayList;
}

/** Format-neutral products shared by fixed-layout Classic export adapters. */
export interface ClassicEditorFixedLayoutFrame {
  /** Ordered, frozen physical content pages. */
  readonly pages: readonly ClassicEditorFixedLayoutFramePage[];
  /** Measurement authority used to produce the frame. */
  readonly textMeasurer: QuireTextMeasurer;
  /** Root of the same layout pass, for adapters that describe structure such as table cells; document-space CSS pixels. */
  readonly layoutRoot: QuireLayoutNode;
}

/** Stable reasons a targetless Classic frame cannot be produced. */
export type ClassicEditorFixedLayoutFrameErrorCode =
  | "physical-pages-unavailable";

/** Style-sheet rule fields read while collecting `@font-face` rules. */
export interface ClassicStylesheetRule {
  /** CSSOM rule type code. */
  readonly type: number;
  /** Declarations of a `@font-face` rule. */
  readonly style?: { getPropertyValue(name: string): string } | undefined;
  /** Nested rules of a `@media` rule. */
  readonly cssRules?: Iterable<ClassicStylesheetRule> | undefined;
  /** Imported sheet of an `@import` rule. */
  readonly styleSheet?: { readonly href: string | null; readonly cssRules?: Iterable<ClassicStylesheetRule> } | null | undefined;
}

/** Document fields read while collecting `@font-face` rules. */
export interface ClassicStylesheetFontOwner {
  /** URL relative sources of inline style sheets resolve against. */
  readonly baseURI: string;
  /** Style sheets mounted by the document. */
  readonly styleSheets: Iterable<{ readonly href: string | null; readonly cssRules?: Iterable<ClassicStylesheetRule> }>;
}

/** One static face file the application mounts through an `@font-face` rule. */
export interface ClassicEditorStylesheetFontFace {
  /** CSS family name. */
  readonly family: string;
  /** Static CSS weight. */
  readonly weight: number;
  /** Whether the face is italic or oblique. */
  readonly italic: boolean;
  /** Absolute URL of the face file. */
  readonly url: string;
  /** CSS `unicode-range` of this shard, when declared. */
  readonly unicodeRange?: string;
  /** Document family names this face stands in for under the editor's substitution rules. */
  readonly acceptedSubstitutions?: readonly string[];
}

/** Fetch used to download face files named by `@font-face` rules. */
export type ClassicStylesheetFontFetch = (url: string) => Promise<{
  /** Whether the response succeeded. */
  readonly ok: boolean;
  /** HTTP status, reported when the download fails. */
  readonly status: number;
  /** Reads the complete face file. */
  arrayBuffer(): Promise<ArrayBuffer>;
}>;
