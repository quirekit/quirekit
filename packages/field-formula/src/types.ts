/** Bounded expression tree derived from the complete source, never persisted. */
export type FieldFormulaExpression =
  | { readonly kind: "number"; readonly value: number }
  | { readonly kind: "name"; readonly name: string }
  | { readonly kind: "range"; readonly from: string; readonly to: string }
  | { readonly kind: "direction"; readonly name: "LEFT" | "RIGHT" | "ABOVE" | "BELOW" }
  | { readonly kind: "unary"; readonly operator: "-" | "%"; readonly operand: FieldFormulaExpression }
  | { readonly kind: "binary"; readonly operator: string; readonly left: FieldFormulaExpression; readonly right: FieldFormulaExpression }
  | { readonly kind: "call"; readonly name: string; readonly arguments: readonly FieldFormulaExpression[] };

/** Complete admitted numeric instruction projection. */
export interface FieldFormulaSpec {
  /** Exact expression spelling between the initial equals sign and switches. */
  readonly expression: string;
  /** Bounded derived syntax tree. */
  readonly ast: FieldFormulaExpression;
  /** Supported numeric picture, or default Word display when null. */
  readonly numberPicture: string | null;
}

/** Public function facts shared by parser and task discovery. */
export interface FieldFormulaFunction {
  /** Standard case-insensitive function identifier. */
  readonly name: string;
  /** Complete valid expression example without the initial equals sign. */
  readonly example: string;
  /** Minimum scalar argument count. */
  readonly minimum: number;
  /** Maximum argument count. */
  readonly maximum: number;
  /** Whether a single table range/cell is accepted. */
  readonly range: boolean;
}

/** Immutable source resolver; domain errors throw a stable formula failure. */
export interface FieldFormulaResolver {
  /** @param name - Bookmark or cell source. @returns Source numeric value. */
  name(name: string): number;
  /** @param expression - Admitted direction/rectangle. @returns Numeric source list. */
  range(expression: Extract<FieldFormulaExpression, { kind: "range" | "direction" }>): readonly number[];
}

/** Internal lexical item; punctuation remains separate from names and numbers. */
export interface FormulaToken {
  /** Exact lexical spelling. */
  readonly text: string;
  /** Literal, source name or grammar punctuation. */
  readonly kind: "number" | "name" | "symbol";
}

/** Pure finite arithmetic outcome before display formatting. */
export type FieldFormulaNumberResult =
  | { readonly ok: true; readonly value: number }
  | { readonly ok: false; readonly diagnostic: string };

/** Fully validated numeric picture section, before choosing a sign branch. */
export interface FieldNumberPictureSection {
  /** Literal content before the numeric slots. */
  readonly prefix: string;
  /** Literal content after the numeric slots. */
  readonly suffix: string;
  /** Integer slots, without grouping commas; empty for an entirely literal section. */
  readonly whole: string;
  /** Decimal slots, without the point. */
  readonly fraction: string;
  /** Whether integer digits use groups of three. */
  readonly grouped: boolean;
}

/** One lexical token with source offsets for non-destructive form projection. */
export interface FieldInstructionToken {
  /** Token role; quoted values remain distinct from field switches. */
  readonly kind: "word" | "quoted" | "switch";
  /** Decoded token text; no escape syntax is admitted in this subset. */
  readonly value: string;
  /** Inclusive UTF-16 source offset. */
  readonly from: number;
  /** Exclusive UTF-16 source offset. */
  readonly to: number;
}

/** Pure evaluation outcome; failure never contains a replacement result. */
export type FieldFormulaEvaluationResult =
  | { readonly ok: true; readonly value: string }
  | { readonly ok: false; readonly diagnostic: string };

/** Read-only interpretation of a complete formula instruction. */
export interface FieldFormulaInstructionAnalysis {
  /** Whether the complete instruction can be evaluated without approximation. */
  readonly ok: boolean;
  /** Field kind, always the formula kind. */
  readonly fieldType: "=";
  /** Date picture; formulas have none. */
  readonly picture: null;
  /** Stable failure code; null for a supported instruction. */
  readonly diagnostic: string | null;
  /** Complete admitted calculation syntax and numeric display. */
  readonly formula?: FieldFormulaSpec;
}

/** One switch of a field code. */
export interface FieldInstructionSwitch {
  /** Switch character after the backslash, case-sensitive. */
  readonly name: string;
  /** Decoded argument of a valued switch; absent for a flag. */
  readonly value?: string;
}

/** A flat field code split into name, positional arguments and switches. */
export interface FieldInstruction {
  /** Upper-case field name, such as `SEQ` or `PAGE`. */
  readonly name: string;
  /** Positional arguments in source order, decoded. */
  readonly args: readonly string[];
  /** Switches in source order; Word lets the last occurrence of a switch win. */
  readonly switches: readonly FieldInstructionSwitch[];
}

/** Field-specific parsing rules. */
export interface FieldInstructionParseOptions {
  /** Switch characters that take one argument beyond the general `*`, `#` and `@`, such as `s` and `r` for SEQ. */
  readonly valued?: readonly string[];
}

/** Numbering formats a `\*` switch can name. */
export type FieldNumberFormat = "arabic" | "upper-roman" | "lower-roman" | "upper-letter" | "lower-letter" | "chinese";

/** One part of a compiled date-time picture. */
export type FieldDatePart =
  | { readonly kind: "text"; readonly value: string }
  | { readonly kind: "field"; readonly value: "yyyy" | "yy" | "MMMM" | "MMM" | "MM" | "M" | "dddd" | "ddd" | "dd" | "d" | "HH" | "H" | "hh" | "h" | "mm" | "m" | "ss" | "s" | "AM/PM" | "am/pm" };
