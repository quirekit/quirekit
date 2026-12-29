import type { OmmlElement, OmmlNode } from "../types";

/** Decoding switches threaded through nested slots. */
export interface DecodeScope {
  /** Whether `&` in text is an equation-array alignment point and `#` starts the row's number. */
  readonly alignment?: boolean;
  /** Whether the slot is a function name, where upright is the ordinary font. */
  readonly name?: boolean;
}

/** One original run with everything it holds, so an unchanged run can be written back as it was. */
export interface OmmlRunRecord {
  /** `m:r` or `w:r` element. */
  readonly node: OmmlElement;
  /** Tokens of the run in order. */
  readonly tokens: OmmlToken[];
}

/** The part of a run that carries one set of properties: the run itself, or a revision inside it. */
export interface OmmlTextHolder {
  /** Owning run; absent for a run created by an edit. */
  readonly record?: OmmlRunRecord;
  /** Run tag, `m:r` or `w:r`. */
  readonly tag: string;
  /** Property elements outside a nested revision: `m:rPr` and `w:rPr`. */
  readonly properties: readonly OmmlElement[];
  /** Revision inside the run (`m:r > w:ins`) that holds the text, with its own `w:rPr`. */
  readonly inner?: { readonly node: OmmlElement; readonly properties: readonly OmmlElement[] };
}

/** One unit of slot content: a character, a structure, or something without width. */
export interface OmmlToken {
  /** `mark` tokens (bookmarks, field codes, deleted text) take no place in the formula. */
  readonly kind: "character" | "structure" | "mark";
  /** LaTeX of the token inside its font command; empty for marks. */
  readonly latex: string;
  /** Font or text command around a character, or empty. */
  readonly font: string;
  /** Original text of a character or a zero-width character. */
  readonly text?: string;
  /** Text element tag, `m:t` or `w:t`. */
  readonly textTag?: string;
  /** Element of a structure or a mark; absent for text. */
  readonly node?: OmmlElement;
  /** Run content owner; absent for elements beside runs. */
  readonly holder?: OmmlTextHolder;
  /** Transparent wrappers around the token, outermost first. */
  readonly path: readonly OmmlElement[];
}

/** Decodes one structure to complete LaTeX. */
export type StructureDecoder = (node: OmmlElement) => string;

/** Children of a slot or wrapper. */
export type OmmlChildren = readonly OmmlNode[];
