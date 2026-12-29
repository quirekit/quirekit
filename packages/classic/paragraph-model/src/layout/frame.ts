import type { WordParagraphFormatting, WordParagraphFrame, WordParagraphIndentation } from "../types";
import type { WordParagraphModelFrame } from "./types";

const cssPixelsPerTwip = 1 / 15;

/** Indentation token of a framed paragraph: its own indentation inside the frame. */
export interface WordFramedIndentation {
  /** The paragraph's indentation, applied inside the frame. */
  readonly base: WordParagraphIndentation;
  /** The frame the paragraph sits in. */
  readonly frame: WordParagraphModelFrame;
}

/**
 * Recognizes the all-default tuple Word writes to return a paragraph to the text flow below a framed style.
 *
 * @param frame - Effective Word frame.
 * @returns Whether the frame leaves its paragraph in the text flow.
 */
export function isWordFrameReset(frame: WordParagraphFrame): boolean {
  return frame.yAlign === "inline" && frame.vAnchor === "margin"
    && (frame.hAnchor ?? "text") === "text" && (frame.xAlign ?? "left") === "left" && (frame.dropCap ?? "none") === "none"
    && !frame.x && !frame.y && !frame.w && !frame.h;
}

/**
 * Projects a Word text frame (ISO/IEC 29500-1 §17.3.1.11) into the engine's neutral frame description.
 *
 * Text and margin anchors resolve in the containing flow, as Word does for them; a margin drop cap hangs before the
 * flow. Page-relative positions and margin or page vertical anchors are placed at the anchoring paragraph until page
 * geometry reaches paragraph layout.
 *
 * @param frame - Effective Word frame.
 * @returns Neutral frame in CSS pixels.
 */
export function projectWordParagraphFrame(frame: WordParagraphFrame): WordParagraphModelFrame {
  const width = frame.w !== undefined && frame.w > 0 ? frame.w * cssPixelsPerTwip : undefined;
  // A drop cap in the margin hangs before the text it belongs to.
  const align = frame.dropCap === "margin" ? "before" as const
    : frame.xAlign === "right" || frame.xAlign === "outside" ? "end" as const
    : frame.xAlign === "center" ? "center" as const : "start" as const;
  const byOffset = frame.dropCap !== "margin" && frame.xAlign === undefined && frame.x !== undefined;
  // Word reads a margin anchor without a vertical offset as anchored to the text.
  const textAnchored = frame.vAnchor === undefined || frame.vAnchor === "text";
  const rule = frame.hRule ?? (frame.h !== undefined ? "atLeast" : "auto");
  return {
    key: JSON.stringify(frame),
    horizontal: { ...(byOffset ? { offset: frame.x! * cssPixelsPerTwip } : { align }), ...(width === undefined ? {} : { width }) },
    offsetY: textAnchored && frame.yAlign === undefined ? (frame.y ?? 0) * cssPixelsPerTwip : 0,
    ...(rule === "auto" || frame.h === undefined || frame.h <= 0 ? {} : { height: { value: frame.h * cssPixelsPerTwip, rule } }),
    wrap: frame.wrap === "notBeside" || frame.wrap === "none" ? "band" : "around",
    clearance: { inline: (frame.hSpace ?? 0) * cssPixelsPerTwip, block: (frame.vSpace ?? 0) * cssPixelsPerTwip },
    // Word indents a line that starts exactly at a drop cap's end too: a 3-line drop on a 3-line-high frame indents 4.
    ...(frame.dropCap === "drop" || frame.dropCap === "margin" ? { holdsTouchingLine: true } : {})
  };
}

/**
 * @param formatting - Effective paragraph formatting.
 * @returns The frame of a framed paragraph, or undefined.
 */
export function readWordParagraphFrame(formatting: WordParagraphFormatting): WordParagraphFrame | undefined {
  return formatting.frame ?? undefined;
}

/**
 * Resolves a frame's interval in a flow of the given width.
 *
 * @param frame - Neutral frame.
 * @param width - Inline size of the containing flow.
 * @returns Start and width of a frame with a fixed width, or undefined when it sizes to its content.
 */
export function resolveWordFrameInterval(frame: WordParagraphModelFrame, width: number): { readonly start: number; readonly width: number } | undefined {
  const frameWidth = frame.horizontal.width;
  if (frameWidth === undefined) return undefined;
  const start = frame.horizontal.offset
    ?? (frame.horizontal.align === "end" ? width - frameWidth : frame.horizontal.align === "center" ? (width - frameWidth) / 2 : 0);
  return { start: Math.max(0, start), width: frameWidth };
}

/**
 * @param token - Indentation token from the paragraph projection.
 * @returns Whether it belongs to a framed paragraph.
 */
export function isWordFramedIndentation(token: unknown): token is WordFramedIndentation {
  return token !== null && typeof token === "object" && "frame" in token && "base" in token;
}
