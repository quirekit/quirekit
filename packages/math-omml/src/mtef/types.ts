import type { OmmlElement } from "../types";

/** Part of an old equation that Word's formula format cannot hold, or that could not be read. */
export type LegacyEquationProblemCode =
  /** The bytes end early or contradict themselves. */
  | "damaged"
  /** The object holds no equation. */
  | "empty"
  /** Written by a version whose records are not understood. */
  | "version"
  /** Long division has no counterpart in Word formulas. */
  | "long-division"
  /** Matrices in Word formulas have no ruling lines. */
  | "matrix-lines"
  /** A structure outside the documented set. */
  | "structure"
  /** A character known only by its place in a private font. */
  | "character"
  /** A mark over or through a character outside the documented set. */
  | "mark";

/** One reason an old equation stays as it is. */
export interface LegacyEquationProblem {
  /** Kind of the unsupported part. */
  readonly code: LegacyEquationProblemCode;
  /** Code point or record number that identifies the part, for diagnostics. */
  readonly detail?: string | undefined;
}

/** Outcome of converting one old equation; a partial formula is never returned. */
export type LegacyEquationConversion =
  | { readonly ok: true; readonly element: OmmlElement }
  | { readonly ok: false; readonly problems: readonly LegacyEquationProblem[] };

/** How a character is styled, independent of the version that recorded it. */
export interface MtefCharacterStyle {
  /** Role of the character: the named MathType styles, or a font chosen by the author. */
  readonly role: "text" | "function" | "variable" | "symbol" | "number" | "font";
  /** Bold ink; undefined follows the role. */
  readonly bold: boolean;
  /** Slanted ink. */
  readonly italic: boolean;
  /** Font the author chose; undefined for the named styles. */
  readonly font?: string | undefined;
}

/** One character with the marks attached to it. */
export interface MtefCharacter {
  /** Discriminant. */
  readonly kind: "character";
  /** MTCode value, a superset of Unicode; undefined when only a font position is recorded. */
  readonly code: number | undefined;
  /** Position in the font, when recorded. */
  readonly position: number | undefined;
  /** Resolved style. */
  readonly style: MtefCharacterStyle;
  /** Mark codes from the inside out. */
  readonly marks: readonly number[];
}

/** One line of content; a slot of a structure or a row of a pile. */
export interface MtefLine {
  /** Discriminant. */
  readonly kind: "line";
  /** Whether the slot exists only as a placeholder. */
  readonly absent: boolean;
  /** Content in reading order. */
  readonly items: readonly MtefItem[];
}

/** One structure such as a fraction; codes keep the numbering of the version that wrote them. */
export interface MtefTemplate {
  /** Discriminant. */
  readonly kind: "template";
  /** Structure number. */
  readonly selector: number;
  /** Variant of the structure. */
  readonly variation: number;
  /** Slots in recorded order. */
  readonly slots: readonly MtefLine[];
  /** Characters the structure draws itself, such as fences and operators. */
  readonly characters: readonly MtefCharacter[];
}

/** Lines stacked above each other. */
export interface MtefPile {
  /** Discriminant. */
  readonly kind: "pile";
  /** 1 left, 2 center, 3 right, 4 at relations, 5 at decimal points. */
  readonly align: number;
  /** Rows from the top. */
  readonly rows: readonly MtefLine[];
}

/** A grid of slots. */
export interface MtefMatrix {
  /** Discriminant. */
  readonly kind: "matrix";
  /** Alignment inside each column: 0 left, 1 center, 2 right; larger values align at characters. */
  readonly align: number;
  /** Number of columns. */
  readonly columns: number;
  /** Whether any ruling line is drawn. */
  readonly ruled: boolean;
  /** Cells row by row. */
  readonly cells: readonly MtefLine[];
}

/** Content of a line. */
export type MtefItem = MtefCharacter | MtefTemplate | MtefPile | MtefMatrix;

/** A decoded equation. */
export interface MtefEquation {
  /** Which structure numbering applies: 3 for Equation Editor and MathType 3.5, 5 for MathType 4 and later. */
  readonly generation: 3 | 5;
  /** Top-level rows; one for an ordinary equation. */
  readonly body: MtefPile;
}

/** Raised inside the reader and converter; reported as a {@link LegacyEquationProblem}. */
export class MtefProblem extends Error {
  /**
   * @param code - Kind of the unsupported part.
   * @param detail - Identifying number, when there is one.
   */
  constructor(readonly code: LegacyEquationProblemCode, readonly detail?: string) {
    super(detail === undefined ? code : `${code}: ${detail}`);
  }
}
