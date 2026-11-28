/** Counter formats for generated list and heading numbers, matching the Word numbering value space without bullets. */
export type TextCounterFormat =
  | "aiueo"
  | "aiueoFullWidth"
  | "arabicAbjad"
  | "arabicAlpha"
  | "bahtText"
  | "cardinalText"
  | "chicago"
  | "chineseCounting"
  | "chineseCountingThousand"
  | "chineseLegalSimplified"
  | "chosung"
  | "custom"
  | "decimal"
  | "decimalEnclosedCircle"
  | "decimalEnclosedCircleChinese"
  | "decimalEnclosedFullstop"
  | "decimalEnclosedParen"
  | "decimalFullWidth"
  | "decimalFullWidth2"
  | "decimalHalfWidth"
  | "decimalZero"
  | "dollarText"
  | "ganada"
  | "hebrew1"
  | "hebrew2"
  | "hex"
  | "hindiConsonants"
  | "hindiCounting"
  | "hindiNumbers"
  | "hindiVowels"
  | "ideographDigital"
  | "ideographEnclosedCircle"
  | "ideographLegalTraditional"
  | "ideographTraditional"
  | "ideographZodiac"
  | "ideographZodiacTraditional"
  | "iroha"
  | "irohaFullWidth"
  | "japaneseCounting"
  | "japaneseDigitalTenThousand"
  | "japaneseLegal"
  | "koreanCounting"
  | "koreanDigital"
  | "koreanDigital2"
  | "koreanLegal"
  | "lowerLetter"
  | "lowerRoman"
  | "none"
  | "numberInDash"
  | "ordinal"
  | "ordinalText"
  | "russianLower"
  | "russianUpper"
  | "taiwaneseCounting"
  | "taiwaneseCountingThousand"
  | "taiwaneseDigital"
  | "thaiCounting"
  | "thaiLetters"
  | "thaiNumbers"
  | "upperLetter"
  | "upperRoman"
  | "vietnameseCounting";

/** Language slots that select language-aware counter text. */
export interface TextCounterLanguage {
  /** Default Latin or general language tag. */
  readonly value?: string | undefined;
  /** East Asian language tag used by ideographic counter formats. */
  readonly eastAsia?: string | undefined;
  /** Bidirectional language tag used by Arabic and Hebrew counter formats. */
  readonly bidi?: string | undefined;
}

/** Context required by language-aware and custom counter formatters. */
export interface TextCounterFormatOptions {
  /** Explicit language slots of the generated number. */
  readonly language?: TextCounterLanguage | undefined;
  /** Office 2010 expression accompanying a custom number format. */
  readonly customFormat?: string | undefined;
}
