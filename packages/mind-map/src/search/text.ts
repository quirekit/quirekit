import type { MindMapSearchQuery } from "./types";

/** East Asian scripts, where whole-word matching has no word boundary to rely on. */
const eastAsianText = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
/** Letters and digits in any script. */
const wordCharacter = /[\p{L}\p{N}]/u;
const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** @param text - Query text. @returns Whether whole-word matching applies to the query. */
export function mindMapWholeWordAvailable(text: string): boolean {
  return !eastAsianText.test(text);
}

/**
 * Folds case per code point, keeping each folded unit's source range, because folding can change
 * length (`İ` lowercases to two units).
 * @param text - Source value. @param caseSensitive - Whether case is kept.
 * @returns Folded text with the source start and end of every folded unit.
 */
function fold(text: string, caseSensitive: boolean) {
  let folded = "", offset = 0;
  const starts: number[] = [], ends: number[] = [];
  for (const point of text) {
    const unit = caseSensitive ? point : point.toLowerCase(), end = offset + point.length;
    folded += unit;
    for (let index = 0; index < unit.length; index++) { starts.push(offset); ends.push(end); }
    offset = end;
  }
  return { folded, starts, ends };
}

/** @param text - Source value. @returns Every grapheme cluster boundary, including both ends. */
function boundaries(text: string): ReadonlySet<number> {
  const result = new Set([text.length]);
  for (const { index } of graphemes.segment(text)) result.add(index);
  return result;
}

/** @param text - Source value. @param start - Match start. @param end - Match end. @returns Whether no letter or digit touches the range. */
function wordBounded(text: string, start: number, end: number): boolean {
  const code = text.charCodeAt(start - 1), low = start > 1 && code >= 0xdc00 && code <= 0xdfff;
  const before = start === 0 ? "" : String.fromCodePoint(text.codePointAt(start - (low ? 2 : 1))!);
  const after = end < text.length ? String.fromCodePoint(text.codePointAt(end)!) : "";
  return !wordCharacter.test(before) && !wordCharacter.test(after);
}

/**
 * Finds a query in one value. A rejected candidate does not consume text, so a later overlapping
 * start may still match; an accepted match resumes the search after its end.
 * @param text - Source value. @param query - Literal query and options.
 * @returns Non-overlapping UTF-16 ranges, left to right.
 */
export function findMindMapText(text: string, query: MindMapSearchQuery): readonly { readonly start: number; readonly end: number }[] {
  const caseSensitive = query.caseSensitive === true, whole = query.wholeWord === true && mindMapWholeWordAvailable(query.text);
  const needle = fold(query.text, caseSensitive).folded;
  if (!needle || !text) return [];
  const { folded, starts, ends } = fold(text, caseSensitive);
  const ranges: { start: number; end: number }[] = [];
  let edges: ReadonlySet<number> | undefined;
  for (let index = folded.indexOf(needle); index !== -1;) {
    const start = starts[index]!, end = ends[index + needle.length - 1]!;
    // A folded match may begin or end inside one source code point's folding.
    const aligned = (index === 0 || starts[index - 1] !== start) && (index + needle.length === folded.length || starts[index + needle.length] !== starts[index + needle.length - 1]);
    edges ??= boundaries(text);
    if (aligned && edges.has(start) && edges.has(end) && (!whole || wordBounded(text, start, end))) {
      ranges.push({ start, end });
      index = folded.indexOf(needle, index + needle.length);
    } else index = folded.indexOf(needle, index + 1);
  }
  return ranges;
}
