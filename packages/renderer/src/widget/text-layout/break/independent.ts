/**
 * Code point ranges whose graphemes each form their own line-break unit: East Asian wide and fullwidth text
 * (ideographs, kana including halfwidth katakana, Hangul, Bopomofo, Yi, CJK punctuation and symbols, fullwidth
 * forms, wide emoji) and the Southeast Asian scripts that need dictionary word breaking. Sorted by start.
 */
const independentRanges: readonly (readonly [number, number])[] = [
  [0x0e00, 0x0eff], // Thai, Lao
  [0x1000, 0x109f], // Myanmar
  [0x1100, 0x11ff], // Hangul Jamo
  [0x1780, 0x17ff], // Khmer
  [0x2e80, 0x303f], // CJK radicals, Kangxi radicals, ideographic description, CJK symbols and punctuation
  [0x3040, 0x33ff], // Kana, Bopomofo, Hangul compatibility Jamo, Kanbun, CJK strokes, enclosed and compatibility
  [0x3400, 0x4dbf], // CJK extension A
  [0x4e00, 0x9fff], // CJK unified ideographs
  [0xa000, 0xa4cf], // Yi
  [0xa960, 0xa97f], // Hangul Jamo extended A
  [0xa9e0, 0xa9ff], // Myanmar extended B
  [0xaa60, 0xaa7f], // Myanmar extended A
  [0xac00, 0xd7ff], // Hangul syllables and Jamo extended B
  [0xf900, 0xfaff], // CJK compatibility ideographs
  [0xfe10, 0xfe1f], // Vertical forms
  [0xfe30, 0xfe6f], // CJK compatibility forms, small form variants
  [0xff00, 0xffef], // Halfwidth and fullwidth forms
  [0x1f000, 0x1faff], // Emoji and pictographic symbols
  [0x20000, 0x3fffd] // CJK extensions B and later
];

/**
 * Checks whether a code point starts a grapheme that breaks on its own. Every other non-space grapheme is a word
 * character: Latin, Greek and Cyrillic letters, digits, ASCII punctuation, curly quotes, dashes and ellipses join
 * adjacent word characters, so a string such as `99.99%` or `résumé` never breaks inside.
 *
 * @param code - First code point of the grapheme.
 * @returns Whether the grapheme is an independent break unit.
 */
export function breaksIndependently(code: number): boolean {
  if (code < 0x0e00) return false;
  let low = 0;
  let high = independentRanges.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const [start, end] = independentRanges[middle]!;
    if (code < start) high = middle - 1;
    else if (code > end) low = middle + 1;
    else return true;
  }
  return false;
}
