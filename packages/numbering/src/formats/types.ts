import type { numberFormats } from "./names";

/** Number format of a list level, heading, page or note, named as in OOXML. */
export type NumberFormat = (typeof numberFormats)[number];

/** Language slots that select language-aware counter text. */
export interface NumberLanguage {
  /** Default Latin or general language tag. */
  readonly value?: string | undefined;
  /** East Asian language tag used by ideographic counter formats. */
  readonly eastAsia?: string | undefined;
  /** Bidirectional language tag used by Arabic and Hebrew counter formats. */
  readonly bidi?: string | undefined;
}

/** Context required by language-aware and custom counter formatters. */
export interface NumberFormatOptions {
  /** Explicit language slots of the generated number. */
  readonly language?: NumberLanguage | undefined;
  /** Office 2010 expression accompanying a custom number format. */
  readonly customFormat?: string | undefined;
}
