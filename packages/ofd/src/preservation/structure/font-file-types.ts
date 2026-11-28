/** A font of a Document with an embedded file. */
export interface OFDDocumentFontFile {
  /** Font resource ID. */
  readonly id: string;
  /** Declared font name. */
  readonly name: string;
  /** Package entry holding the font file. */
  readonly path: string;
  /** Whether the editor embedded it, in a resource file of its own. */
  readonly editor: boolean;
}

/** What one font draws in a Document. */
export interface OFDFontUsage {
  /** Unicode scalars of its text. */
  readonly codePoints: ReadonlySet<number>;
  /** Glyph IDs its text addresses through glyph transforms. */
  readonly glyphIds: ReadonlySet<number>;
}

/** Replaces the file of an embedded font, keeping its resource. */
export interface OFDReplaceFontFileChange {
  /** Native resource operation. */
  readonly type: "replace-font-file";
  /** Document entry. */
  readonly documentPath: string;
  /** Font resource ID. */
  readonly id: string;
  /** Complete TrueType or OpenType bytes. */
  readonly data: Uint8Array;
}
