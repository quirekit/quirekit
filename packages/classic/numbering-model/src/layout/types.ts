import type { QuireDocumentFontSet, QuireDocumentFontTheme } from "@quirekit/core";
import type { Node } from "@quirekit/pm";
import type { ResolvedWordNumberingMarker } from "../types";

/** Effective text-fragment typography for one generated numbering marker. */
export interface WordNumberingMarkerTypography {
  /** Portable display text; canonical source text remains on the marker model. */
  readonly text: string;
  /** CSS font shorthand shared by marker measurement and paint. */
  readonly font: string;
  /** Explicit glyph color, omitted for inherited/auto color. */
  readonly textColor?: string;
  /** Simple decoration lines supported by the shared fragment contract. */
  readonly textDecoration?: readonly ("underline" | "line-through")[];
  /** Explicit marker font size in CSS pixels, when the numbering level sets one. */
  readonly explicitFontSize?: number | undefined;
  /** Consecutive runs with their own slot fonts when the marker mixes script families; their texts join to `text`. */
  readonly fontRuns?: readonly { readonly text: string; readonly font: string }[] | undefined;
}

/** Picture drawn by a picture-bullet marker, sized in CSS pixels. */
export interface WordNumberingMarkerImage {
  /** Image URL. */
  readonly href: string;
  /** Drawn width. */
  readonly width: number;
  /** Drawn height. */
  readonly height: number;
}

/** Paragraph-owned typography inherited before numbering-level overrides. */
export interface WordNumberingMarkerInheritanceTypography {
  /** Direct paragraph-mark color, omitted for inherited or automatic color. */
  readonly textColor?: string | undefined;
  /** Direct paragraph-mark decoration lines. */
  readonly textDecoration?: readonly ("underline" | "line-through")[] | undefined;
  /** Script font slots inherited from the paragraph mark, absent when none is named. */
  readonly fontSet?: QuireDocumentFontSet | undefined;
  /** Inherited `w:rFonts/@hint` token. */
  readonly fontSelectionHint?: unknown;
  /** Inherited East Asian language consulted by the hint. */
  readonly languageEastAsia?: string | undefined;
  /** Paragraph base direction the marker text resolves its bidirectional order against. */
  readonly baseDirection?: "ltr" | "rtl" | "auto" | undefined;
}

/**
 * Word list-marker semantics shaped for a layout engine's paragraph model.
 *
 * The shape is structural so this package stays independent of any engine;
 * `@quirekit/classic-layout` registers it with the canvas engine.
 */
export interface WordNumberingModelSemantics {
  /** Resolves list markers keyed by paragraph position. */
  readonly listMarkers: (doc: Node) => ReadonlyMap<number, ResolvedWordNumberingMarker>;
  /** Resolves the tab stop after a marker ending at `end` CSS pixels on the logical axis. */
  readonly markerTab: (marker: unknown, end: number, characterPitch: number) =>
    { readonly position: number; readonly defaultGrid: boolean };
  /** Resolves marker typography from the paragraph font and paragraph-mark paint. */
  readonly markerTypography: (marker: unknown, bodyFont: string, theme: QuireDocumentFontTheme | undefined,
    inheritance: WordNumberingMarkerInheritanceTypography) => WordNumberingMarkerTypography;
  /** Resolves the picture a picture-bullet marker draws in place of its text. */
  readonly markerImage: (marker: unknown, markerFont: string) => WordNumberingMarkerImage | undefined;
  /** Resolves the menu or task-toggle interaction for a marker's paragraph range. */
  readonly markerTarget: (marker: unknown, range: { readonly from: number; readonly to: number }) => {
    readonly handler: string;
    readonly payload: unknown;
    readonly owner: { readonly id: string; readonly name: string; readonly metadata: Readonly<Record<string, unknown>> };
  };
  /** Reports whether a textblock is a checked task. */
  readonly isCheckedTask: (textblock: Node) => boolean;
}
