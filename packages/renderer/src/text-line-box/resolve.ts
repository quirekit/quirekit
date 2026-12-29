import type { TextLineBox, TextLineBoxExtents, TextLineBoxPolicy } from "./types";

/**
 * Resolves one line box the way Word does: a multiple scales only the text's natural height and its extra space goes
 * below the baseline, a compressed multiple moves the baseline up, a minimum puts its extra space above the content, and an
 * exact box centres it.
 * @param content - Union of everything on the line, objects included. @param text - Union of the text runs only.
 * @param policy - Paragraph rule in the same units. @returns Line advance with its ascent above the baseline.
 */
export function resolveTextLineBox(content: TextLineBoxExtents, text: TextLineBoxExtents, policy: TextLineBoxPolicy): TextLineBox {
  const natural = content.ascent + content.descent;
  if (policy.gridPitch !== undefined && policy.mode !== "exact") return resolveGridLineBox(content, policy.gridPitch, policy);
  const height = policy.mode === "multiple" ? natural + (text.ascent + text.descent) * (policy.value - 1)
    : policy.mode === "at-least" ? Math.max(natural, policy.value) : policy.value;
  const extra = height - natural;
  const ascent = policy.mode === "exact" && policy.exactBaselineRatio !== undefined ? height * policy.exactBaselineRatio
    : content.ascent + (policy.mode === "multiple" ? Math.min(0, extra) : policy.mode === "at-least" || extra < 0 ? extra : extra / 2);
  return { height, ascent, descent: height - ascent };
}

/**
 * Places a line on a document grid. A single line takes the fewest whole pitches holding its content. A multiple scales
 * the pitch itself and falls back to whole pitches for content that outgrows it. A minimum raises the grid line and puts
 * the extra space above. The content is centred in the grid line, so room beside ordinary text is free for taller content.
 * @param content - Union of everything on the line. @param pitch - Grid pitch. @param policy - Paragraph rule.
 * @returns Line advance with its ascent above the baseline.
 */
function resolveGridLineBox(content: TextLineBoxExtents, pitch: number, policy: TextLineBoxPolicy): TextLineBox {
  const natural = content.ascent + content.descent;
  // The tolerance absorbs lengths a file stores rounded, which would otherwise take one more pitch.
  const snapped = Math.max(1, Math.ceil(natural / pitch - 1e-6)) * pitch;
  const line = policy.mode === "multiple" && policy.value * pitch >= natural ? policy.value * pitch : snapped;
  const raise = policy.mode === "at-least" ? Math.max(0, policy.value - line) : 0;
  const ascent = content.ascent + (line - natural) / 2 + raise;
  return { height: line + raise, ascent, descent: line + raise - ascent };
}

/**
 * Natural line extents of a font in ems, matching a browser's `line-height: normal` and Word's single spacing: the taller
 * of the horizontal-header box with its line gap and the Windows box, with the extra split evenly above and below.
 * @param font - Font header values in font units. @returns Per-em ascent and descent including half the gap each.
 */
export function resolveTextFontLineExtents(font: { readonly unitsPerEm: number; readonly ascent: number; readonly descent: number;
  readonly lineGap?: number; readonly winAscent?: number; readonly winDescent?: number }): TextLineBoxExtents {
  const ascent = font.ascent / font.unitsPerEm, descent = Math.max(0, -font.descent / font.unitsPerEm);
  const header = ascent + descent + Math.max(0, font.lineGap ?? 0) / font.unitsPerEm;
  const windows = font.winAscent !== undefined && font.winDescent !== undefined ? (font.winAscent + Math.abs(font.winDescent)) / font.unitsPerEm : 0;
  const leading = Math.max(0, Math.max(header, windows) - ascent - descent) / 2;
  return { ascent: ascent + leading, descent: descent + leading };
}
