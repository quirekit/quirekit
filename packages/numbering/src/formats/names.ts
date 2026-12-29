/** Every number format the library writes, matching the value space of OOXML numbering without bullets. */
export const numberFormats = [
  "aiueo",
  "aiueoFullWidth",
  "arabicAbjad",
  "arabicAlpha",
  "bahtText",
  "cardinalText",
  "chicago",
  "chineseCounting",
  "chineseCountingThousand",
  "chineseLegalSimplified",
  "chosung",
  "custom",
  "decimal",
  "decimalEnclosedCircle",
  "decimalEnclosedCircleChinese",
  "decimalEnclosedFullstop",
  "decimalEnclosedParen",
  "decimalFullWidth",
  "decimalFullWidth2",
  "decimalHalfWidth",
  "decimalZero",
  "dollarText",
  "ganada",
  "hebrew1",
  "hebrew2",
  "hex",
  "hindiConsonants",
  "hindiCounting",
  "hindiNumbers",
  "hindiVowels",
  "ideographDigital",
  "ideographEnclosedCircle",
  "ideographLegalTraditional",
  "ideographTraditional",
  "ideographZodiac",
  "ideographZodiacTraditional",
  "iroha",
  "irohaFullWidth",
  "japaneseCounting",
  "japaneseDigitalTenThousand",
  "japaneseLegal",
  "koreanCounting",
  "koreanDigital",
  "koreanDigital2",
  "koreanLegal",
  "lowerLetter",
  "lowerRoman",
  "none",
  "numberInDash",
  "ordinal",
  "ordinalText",
  "russianLower",
  "russianUpper",
  "taiwaneseCounting",
  "taiwaneseCountingThousand",
  "taiwaneseDigital",
  "thaiCounting",
  "thaiLetters",
  "thaiNumbers",
  "upperLetter",
  "upperRoman",
  "vietnameseCounting"
] as const;

const known: ReadonlySet<unknown> = new Set(numberFormats);

/**
 * Reports whether a value names a number format.
 *
 * @param value - Candidate format from a file or stored document.
 * @returns Whether the library can write numbers in it.
 */
export function isNumberFormat(value: unknown): value is (typeof numberFormats)[number] {
  return known.has(value);
}
