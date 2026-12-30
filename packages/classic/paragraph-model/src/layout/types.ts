import type { Node } from "@quirekit/pm";
import type { WordParagraphAlignment } from "../types";

/** Paragraph indentation in CSS pixels on the logical axis. */
export interface WordParagraphModelIndentation {
  /** Inset from logical start. */
  readonly start: number;
  /** Inset from logical end. */
  readonly end: number;
  /** First-line offset; negative values hang. */
  readonly firstLine: number;
}

/** Paragraph border side in CSS pixels. */
export interface WordParagraphModelBorder {
  /** OOXML border style token. */
  readonly style: string;
  /** CSS stroke color, omitted for automatic color. */
  readonly strokeStyle?: string | undefined;
  /** Border width in CSS pixels. */
  readonly lineWidth: number;
  /** Distance from paragraph content in CSS pixels. */
  readonly space: number;
}

/** Paragraph-mark typography in CSS terms. */
export interface WordParagraphModelMarkTypography {
  /** Explicit bold, or null to inherit. */
  readonly bold: boolean | null;
  /** Explicit italic, or null to inherit. */
  readonly italic: boolean | null;
  /** Font size in CSS pixels, or null to inherit. */
  readonly fontSize: number | null;
  /** Latin font family, or null to inherit. */
  readonly fontFamily: string | null;
  /** East Asian font family, or null to inherit. */
  readonly fontFamilyEastAsia: string | null;
  /** Complex-script font family, or null to inherit. */
  readonly fontFamilyComplexScript: string | null;
  /** Opaque font-slot hint read by the profile's font selector, or null to inherit. */
  readonly fontSelectionHint: unknown;
  /** Explicit underline, or null to inherit. */
  readonly underline: boolean | null;
  /** Explicit strike-through, or null to inherit. */
  readonly strike: boolean | null;
  /** Explicit color, or null for automatic color. */
  readonly color: string | null;
}

/** Effective Word paragraph formatting projected for a layout engine. */
/** Neutral frame description of a framed paragraph, in CSS pixels; mirrors the engine's frame contract. */
export interface WordParagraphModelFrame {
  /** Adjacent paragraphs with equal keys share one frame. */
  readonly key: string;
  /** Horizontal placement in the containing flow: an alignment or an offset, and an optional fixed width. */
  readonly horizontal: {
    readonly align?: "start" | "center" | "end" | "before" | undefined;
    readonly offset?: number | undefined;
    readonly width?: number | undefined;
  };
  /** Distance below the anchoring flow position. */
  readonly offsetY: number;
  /** Height rule; absent follows the content. */
  readonly height?: { readonly value: number; readonly rule: "atLeast" | "exact" } | undefined;
  /** Whether text may sit beside the frame. */
  readonly wrap: "around" | "band";
  /** Distance kept between the frame and wrapping text. */
  readonly clearance: { readonly inline: number; readonly block: number };
  /** Whether a line starting exactly at the frame's end still wraps beside it. */
  readonly holdsTouchingLine?: boolean | undefined;
}

export interface WordParagraphModelFormatting {
  /** Single line Word makes of a face box and its line gap, in CSS pixels. */
  readonly fontLineExtents?: WordFontLineExtentsResolver | undefined;
  /** Word-resolved policies for fitting whitespace and CJK punctuation. */
  readonly lineFit?: {
    /** Whether ordinary trailing spaces stay on the current line. */
    readonly hangTrailingSpaces?: boolean | undefined;
    /** Include terminal ordinary spaces in underline geometry and fitting. Omit to retain run decoration without changing line fit. */
    readonly underlineTrailingSpaces?: boolean | undefined;
    /** Whether full-width punctuation can yield its side bearing. */
    readonly compressPunctuation?: boolean | undefined;
    /** Whether adjacent full-width marks drop the blank half between them. */
    readonly compressAdjacentPunctuation?: boolean | undefined;
    /** Whether spaces beside East Asian text and in rows are half an em wide. */
    readonly balanceSpaces?: boolean | undefined;
    /** Whether a full-width closing mark may extend past the line end. */
    readonly hangPunctuation?: boolean | undefined;
    /** Vertical alignment of runs of different heights on a line; absent keeps the shared baseline. */
    readonly textAlignment?: "top" | "center" | "bottom" | undefined;
  } | undefined;
  /** Neutral Han boundary spacing, in fractions of the ideographic font's em. */
  readonly autoSpacing?: {
    /** Latin letter boundary ratio. */
    readonly ideographAlpha?: number | undefined;
    /** ASCII numeric boundary ratio. */
    readonly ideographNumeric?: number | undefined;
  } | undefined;
  /** Protect basic Chinese punctuation boundaries; defaults to true. */
  readonly avoidPunctuationBreaks?: boolean | undefined;
  /** Admitted explicit tab stops in CSS pixels, relative to the text-area edge. */
  readonly tabs?: {
    /** Stops in increasing logical position. */
    readonly stops: readonly {
      /** Logical distance from the unindented content edge. */
      readonly position: number;
      /** Alignment of the following tab field. */
      readonly alignment: "start" | "center" | "end" | "decimal";
      /** Repeated paint character; absent for no leader. */
      readonly leader?: string | undefined;
    }[];
    /** Positive default grid interval in CSS pixels after the final explicit stop. */
    readonly defaultInterval?: number | undefined;
  } | undefined;
  /** Effective Word formatting, passed back to this model. */
  readonly token: unknown;
  /** Stable identity of every layout-affecting field. */
  readonly signature: string;
  /** Effective Word indentation. */
  readonly indentation: unknown;
  /** Logical alignment, or null for start. */
  readonly alignment: WordParagraphAlignment | null;
  /** Explicit base direction, or null to infer. */
  readonly direction: "ltr" | "rtl" | null;
  /** Document-grid snapping, or null to inherit participation. */
  readonly snapToGrid: boolean | null;
  /** Line spacing rule and value in lines or CSS pixels, or null for single spacing. */
  readonly lineSpacing: {
    /** Rule used to compute the line advance. */
    readonly mode: "exact" | "at-least" | "multiple";
    /** Multiplier or physical height in CSS pixels. */
    readonly value: number;
    /** Baseline fraction used only for exact line boxes. */
    readonly exactBaselineRatio?: number | undefined;
  } | null;
  /** Whether line metrics come from measured glyphs rather than the inherited strut. */
  readonly naturalLineMetrics: boolean;
  /** Block pagination policy including Word's widow and orphan default. */
  readonly pagination: {
    readonly breakBefore?: "page" | undefined;
    readonly keepTogether?: boolean | undefined;
    readonly keepWithNext?: boolean | undefined;
    readonly widows?: number | undefined;
    readonly orphans?: number | undefined;
    readonly lineFitsByText?: boolean | undefined;
  };
  /** Paragraph-mark typography, or null when the paragraph mark carries none. */
  readonly markTypography: WordParagraphModelMarkTypography | null;
  /** Text frame the paragraph sits in; absent for paragraphs in the text flow. */
  readonly frame?: WordParagraphModelFrame | undefined;
  /** Adjacent-paragraph spacing context: same-key neighbours suppress the contextual side's spacing. */
  readonly spacingContext?: {
    /** Identity compared with adjacent paragraphs (the effective paragraph style). */
    readonly key: string;
    /** Whether this paragraph's spacing toward a same-key neighbour is ignored. */
    readonly contextual: boolean;
    /** Paragraph style and numbering instance, compared by automatic spacing; absent outside a list. */
    readonly listKey?: string | undefined;
    /** Automatic sides; the after side also drops at the end of a table cell. */
    readonly automatic?: { readonly before: boolean; readonly after: boolean; readonly afterAtEnd: boolean } | undefined;
  } | undefined;
  /** Shading fill and logical borders, or null for a plain paragraph. */
  readonly decoration: {
    /** Symmetric expansion of the text indentation interval in CSS pixels. */
    readonly inlineOutset?: number | undefined;
    readonly fill?: string | undefined;
    readonly top?: WordParagraphModelBorder | undefined;
    readonly bottom?: WordParagraphModelBorder | undefined;
    readonly start?: WordParagraphModelBorder | undefined;
    readonly end?: WordParagraphModelBorder | undefined;
    /** Border drawn between paragraphs of one border group. */
    readonly between?: WordParagraphModelBorder | undefined;
    /** Adjacent paragraphs with equal keys form one border group, as in Word. */
    readonly groupKey?: string | undefined;
  } | null;
}

/** Document fact an indentation token may carry for `resolveIndentation`. */
export interface WordParagraphIndentationPitch {
  /** Size of the default paragraph style in CSS pixels, in which start and end indents count characters. */
  readonly sideCharacterPitch?: number | undefined;
}

/**
 * Word paragraph semantics shaped for a layout engine's paragraph model.
 *
 * The shape is structural so this package stays independent of any engine;
 * `@quirekit/classic-layout` registers it with the canvas engine.
 */
export interface WordParagraphModelSemantics {
  /** Reads a paragraph node's direct Word indentation. */
  readonly nodeIndentation: (node: Node) => unknown;
  /**
   * Resolves Word indentation into CSS pixels inside a flow of the given width. The character pitch is the size of the
   * paragraph's first text in CSS pixels; the token may carry another one for start and end.
   */
  readonly resolveIndentation: (indentation: unknown, characterPitch: number,
    characterGrid?: WordParagraphModelCharacterGrid | null, containerWidth?: number) => WordParagraphModelIndentation;
  /** Reads whether justified lines ending in a soft break stretch. */
  readonly justifySoftBreaks: (doc: Node) => boolean;
  /** Reports whether a paragraph mark after a closing page break moves to the next page. */
  readonly splitPageBreakMark: (doc: Node) => boolean;
  /** Resolves line metrics from the paragraph's line spacing and natural metrics in CSS pixels. */
  readonly lineMetrics: (formatting: WordParagraphModelFormatting, naturalLineHeight: number, naturalBaselineOffset: number) =>
    { readonly lineHeight: number; readonly baselineOffset: number; readonly mode: "minimum" | "exact" };
  /** Resolves space before and after the paragraph in CSS pixels; `gridLinePitch` is the section line grid's pitch, if any. */
  readonly blockSpacing: (formatting: WordParagraphModelFormatting, gridLinePitch: number | undefined) =>
    { readonly before: number; readonly after: number };
}

/** Vertical extents of one font around its baseline in CSS pixels. */
export interface WordFontLineExtents {
  /** Extent above the baseline. */
  readonly ascent: number;
  /** Extent below the baseline. */
  readonly descent: number;
}

/**
 * Decides the single line of one font.
 * @param font - CSS font shorthand of the measured run.
 * @param measured - Measured face box and the gap the font asks for between lines.
 * @param onGrid - Whether the line sits on the section's line grid.
 * @param sample - Glyph that was measured.
 * @returns Extents of the single line, gap included, or null to split the gap around the face box.
 */
export type WordFontLineExtentsResolver = (
  font: string, measured: WordFontLineExtents & { readonly lineGap: number }, onGrid: boolean, sample: string
) => WordFontLineExtents | null;

/** Neutral container allocation used only to resolve relative paragraph geometry. */
export interface WordParagraphModelCharacterGrid {
  /** Natural-width spacing or integral cell allocation. */
  readonly mode: "spacing" | "cells";
  /** Extra CSS pixels added to the paragraph's natural character width. */
  readonly spacing: number;
  /** CSS pixel distance between strict cell boundaries. */
  readonly pitch: number;
}
