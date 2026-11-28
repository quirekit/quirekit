import type { WordParagraphFormatting, WordParagraphFrame } from "../types";

/** Where a drop cap sits: none, dropped into the text, or hung in the margin. */
export type WordParagraphDropCapPosition = "none" | "drop" | "margin";

/** Drop cap settings as Word's drop cap dialog edits them. */
export interface WordParagraphDropCapSettings {
  /** Where the letter sits. */
  readonly position: WordParagraphDropCapPosition;
  /** Number of text lines the letter spans, from 1 to 10. */
  readonly lines: number;
  /** Font of the letter, or null to keep the paragraph's. */
  readonly fontFamily: string | null;
  /** Distance between the letter and the text in twips. */
  readonly distanceTwips: number;
}

/** Word's dialog defaults: three lines, the paragraph's font, no extra distance. */
export const defaultWordParagraphDropCapSettings: WordParagraphDropCapSettings = Object.freeze({
  position: "drop", lines: 3, fontFamily: null, distanceTwips: 0
});

/**
 * Reports whether a paragraph is a drop cap, the frame Word creates for a dropped first letter (§17.3.1.11).
 *
 * @param formatting - Effective direct paragraph formatting.
 * @returns Whether its frame is a drop cap.
 */
export function isWordParagraphDropCap(formatting: WordParagraphFormatting): boolean {
  return formatting.frame?.dropCap === "drop" || formatting.frame?.dropCap === "margin";
}

/**
 * Builds the frame of a drop cap: a dropped letter anchors to the text, a hung one to the page, and text wraps around both.
 *
 * @param settings - Drop cap settings with a position other than none.
 * @returns Frame properties.
 */
export function createWordParagraphDropCapFrame(settings: WordParagraphDropCapSettings): WordParagraphFrame {
  return {
    dropCap: settings.position === "margin" ? "margin" : "drop",
    lines: settings.lines,
    wrap: "around",
    vAnchor: "text",
    hAnchor: settings.position === "margin" ? "page" : "text",
    ...(settings.distanceTwips > 0 ? { hSpace: Math.round(settings.distanceTwips) } : {})
  };
}

/**
 * Sizes a drop cap so the letter spans its lines: the paragraph is exactly `lines` text lines high, and the letter's
 * em reaches from the first line's top to the last line's baseline, rounded down to a half point as Word stores sizes.
 *
 * @param lines - Lines the letter spans.
 * @param lineHeightPoints - Height of one line of the text beside the letter.
 * @returns Letter size in points and the paragraph's exact line height in twips.
 */
export function measureWordParagraphDropCap(lines: number, lineHeightPoints: number): { readonly fontSizePoints: number; readonly lineTwips: number } {
  // A line's text ascent is about four fifths of its height.
  const em = (lines - 1 + 0.8) * lineHeightPoints;
  return { fontSizePoints: Math.max(1, Math.floor(em * 2) / 2), lineTwips: Math.round(lines * lineHeightPoints * 20) };
}

/**
 * Reads the drop cap settings of a drop cap paragraph.
 *
 * @param formatting - Direct formatting of the drop cap paragraph.
 * @param fontFamily - Font of its letter, if set.
 * @returns Settings, or the defaults when the paragraph is not a drop cap.
 */
export function readWordParagraphDropCapSettings(formatting: WordParagraphFormatting, fontFamily: string | null): WordParagraphDropCapSettings {
  const frame = formatting.frame;
  if (!isWordParagraphDropCap(formatting) || frame == null) return { ...defaultWordParagraphDropCapSettings, position: "none" };
  return { position: frame.dropCap === "margin" ? "margin" : "drop", lines: frame.lines ?? 1, fontFamily, distanceTwips: frame.hSpace ?? 0 };
}
