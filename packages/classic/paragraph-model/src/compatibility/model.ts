import type { WordParagraphCompatibility } from "./types";

/** @param value - Untrusted attrs or typed LitAST settings. @returns Valid paragraph decisions. */
export function normalizeWordParagraphCompatibility(value: unknown): WordParagraphCompatibility {
  if (value === null || typeof value !== "object") return {};
  const { doNotExpandShiftReturn, wrapTrailSpaces, ulTrailSpace, characterSpacingControl, splitPgBreakAndParaMark, adjustLineHeightInTable,
    compatibilityMode, noPunctuationKerning, balanceSingleByteDoubleByteWidth, noLeading } = value as Record<string, unknown>;
  return {
    ...(typeof compatibilityMode === "number" && Number.isInteger(compatibilityMode) && compatibilityMode > 0 ? { compatibilityMode } : {}),
    ...(typeof adjustLineHeightInTable === "boolean" ? { adjustLineHeightInTable } : {}),
    ...(typeof noLeading === "boolean" ? { noLeading } : {}),
    ...(typeof noPunctuationKerning === "boolean" ? { noPunctuationKerning } : {}),
    ...(typeof balanceSingleByteDoubleByteWidth === "boolean" ? { balanceSingleByteDoubleByteWidth } : {}),
    ...(typeof doNotExpandShiftReturn === "boolean" ? { doNotExpandShiftReturn } : {}),
    ...(typeof splitPgBreakAndParaMark === "boolean" ? { splitPgBreakAndParaMark } : {}),
    ...(typeof wrapTrailSpaces === "boolean" ? { wrapTrailSpaces } : {}),
    ...(typeof ulTrailSpace === "boolean" ? { ulTrailSpace } : {}),
    ...(characterSpacingControl === "doNotCompress" || characterSpacingControl === "compressPunctuation"
      || characterSpacingControl === "compressPunctuationAndJapaneseKana" ? { characterSpacingControl } : {})
  };
}

/** @param value - Document paragraph compatibility attrs. @returns Whether a paragraph mark after a page break moves to the next page. */
export function resolveWordParagraphSplitPageBreakMark(value: unknown): boolean {
  return normalizeWordParagraphCompatibility(value).splitPgBreakAndParaMark === true;
}

/** @param value - Document paragraph compatibility attrs. @returns Neutral soft-break layout policy. */
export function resolveWordParagraphJustifySoftBreaks(value: unknown): boolean {
  return normalizeWordParagraphCompatibility(value).doNotExpandShiftReturn !== true;
}
