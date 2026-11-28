import type { WordNumberingFormat } from "../../types";

/**
 * Word's HTML name for each counter format, as Word 16 writes `mso-level-number-format` when it copies a list.
 * Decimal is Word's default and is left out; `bahtText` and `dollarText` have no HTML name and copy as decimal.
 */
const msoFormats: Partial<Record<WordNumberingFormat, string>> = {
  aiueo: "aiueo", aiueoFullWidth: "aiueo-full-width", arabicAbjad: "arabic-abjad", arabicAlpha: "arabic-alpha",
  bullet: "bullet", cardinalText: "cardinal-text", chicago: "chicago", chineseCounting: "chinese-counting",
  chineseCountingThousand: "chinese-counting-thousand", chineseLegalSimplified: "chinese-legal-simplified", chosung: "chosung",
  decimalEnclosedCircle: "decimal-enclosed-circle", decimalEnclosedCircleChinese: "decimal-enclosed-circle-chinese",
  decimalEnclosedFullstop: "decimal-enclosed-fullstop", decimalEnclosedParen: "decimal-enclosed-paren",
  decimalFullWidth: "decimal-full-width", decimalFullWidth2: "decimal-full-width", decimalHalfWidth: "decimal-half-width",
  decimalZero: "arabic-leading-zero", ganada: "ganada", hebrew1: "hebrew-1", hebrew2: "hebrew-2", hex: "hexadecimal",
  hindiConsonants: "hindi-2", hindiCounting: "hindi-4", hindiNumbers: "hindi-3", hindiVowels: "hindi-1",
  ideographDigital: "ideograph-digital", ideographEnclosedCircle: "ideograph-enclosed-circle",
  ideographLegalTraditional: "ideograph-legal-traditional", ideographTraditional: "ideograph-traditional",
  ideographZodiac: "ideograph-zodiak", ideographZodiacTraditional: "ideograph-zodiak-traditional", iroha: "iroha",
  irohaFullWidth: "iroha-full-width", japaneseCounting: "japanese-counting", japaneseDigitalTenThousand: "japanese-digital-ten-thousand",
  japaneseLegal: "japanese-legal", koreanCounting: "korean-counting", koreanDigital: "hangul-digital", koreanDigital2: "korean-digital",
  koreanLegal: "korean-legal", lowerLetter: "alpha-lower", lowerRoman: "roman-lower", none: "none", numberInDash: "num-in-dash",
  ordinal: "ordinal", ordinalText: "ordinal-text", russianLower: "lower-rus", russianUpper: "upper-rus",
  taiwaneseCounting: "taiwanese-counting", taiwaneseCountingThousand: "taiwanese-counting-thousand",
  taiwaneseDigital: "taiwanese-digital", thaiCounting: "thai-3", thaiLetters: "thai-1", thaiNumbers: "thai-2",
  upperLetter: "alpha-upper", upperRoman: "roman-upper", vietnameseCounting: "vietnamese-1"
};

/** CSS list styles for the formats other applications can show natively. */
const cssFormats: Partial<Record<WordNumberingFormat, string>> = {
  decimal: "decimal", decimalZero: "decimal-leading-zero", lowerLetter: "lower-alpha", upperLetter: "upper-alpha",
  lowerRoman: "lower-roman", upperRoman: "upper-roman", chineseCounting: "simp-chinese-informal",
  chineseCountingThousand: "simp-chinese-informal", chineseLegalSimplified: "simp-chinese-formal",
  taiwaneseCounting: "trad-chinese-informal", taiwaneseCountingThousand: "trad-chinese-informal",
  ideographLegalTraditional: "trad-chinese-formal", ideographTraditional: "cjk-heavenly-stem",
  ideographZodiac: "cjk-earthly-branch", japaneseCounting: "japanese-informal", japaneseLegal: "japanese-formal",
  aiueo: "katakana", aiueoFullWidth: "katakana", iroha: "katakana-iroha", irohaFullWidth: "katakana-iroha",
  hebrew1: "hebrew", decimalFullWidth: "cjk-decimal", ideographDigital: "cjk-decimal"
};

/** HTML `type` attribute values understood by every HTML reader. */
const htmlTypes: Partial<Record<WordNumberingFormat, string>> = {
  decimal: "1", lowerLetter: "a", upperLetter: "A", lowerRoman: "i", upperRoman: "I"
};

/** @param format - Level format. @returns Word's `mso-level-number-format` value, or undefined for its decimal default. */
export function readWordHtmlNumberFormat(format: WordNumberingFormat): string | undefined {
  return msoFormats[format];
}

/** @param format - Level format. @returns CSS `list-style-type`, or undefined when no standard style matches. */
export function readWordCssListStyle(format: WordNumberingFormat): string | undefined {
  return cssFormats[format];
}

/** @param format - Level format. @returns HTML `ol` `type` attribute, or undefined. */
export function readWordHtmlListType(format: WordNumberingFormat): string | undefined {
  return htmlTypes[format];
}

/**
 * Chooses a CSS bullet that resembles the level's bullet character.
 * @param text - Level bullet text.
 * @returns `list-style-type` value.
 */
export function readWordCssBullet(text: string): string {
  if (/^[○◦oｏ]$/u.test(text.trim())) return "circle";
  if (/^[■▪□§]$/u.test(text.trim())) return "square";
  return "disc";
}
