/** Character rewrite offered by the Word "Change Case" menu. */
export type TextCaseMode =
  | "sentence"
  | "lower"
  | "upper"
  | "capitalize"
  | "toggle"
  | "halfwidth"
  | "fullwidth";

/** One character of a text block with its rewrite eligibility. */
export interface TextCaseUnit {
  /** Source character (one code point). */
  readonly char: string;
  /** Owner-defined position of the character, or -1 for a word separator such as an inline atom. */
  readonly pos: number;
  /** Whether the character is selected and may be rewritten. */
  readonly target: boolean;
}
