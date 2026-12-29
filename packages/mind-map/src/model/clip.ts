const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/**
 * Shortens text to a UTF-16 budget without splitting a character an editor shows as one, such as
 * an emoji with its modifiers or a letter with its combining marks.
 * @param text - Literal text. @param limit - Maximum UTF-16 length.
 * @returns The longest prefix of whole grapheme clusters within the limit.
 */
export function clipMindMapText(text: string, limit: number): string {
  if (text.length <= limit) return text;
  let end = 0;
  for (const { index, segment } of graphemes.segment(text)) {
    if (index + segment.length > limit) break;
    end = index + segment.length;
  }
  return text.slice(0, end);
}
