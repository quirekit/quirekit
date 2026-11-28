/**
 * Flattened attribute map of one token. Keys are `a:<attr>[/<field>]` for
 * node attributes and `m:<mark>[/<attr>]` for marks; values are encoded with
 * the sentinels in `tokens/attrs.ts` so `null` stays free for removals.
 */
export type TokenAttrs = Readonly<Record<string, unknown>>;

/** One UTF-16 code unit of text. */
export interface CharToken {
  /** Kind tag. */
  readonly k: "c";
  /** The code unit. */
  readonly c: string;
  /** Mark keys of the character. */
  readonly a: TokenAttrs;
}

/** Start of a node with content; occupies the node's opening position. */
export interface OpenToken {
  /** Kind tag. */
  readonly k: "o";
  /** Node type name. */
  readonly t: string;
  /** Node attribute and mark keys. */
  readonly a: TokenAttrs;
}

/** End of the innermost open node; occupies its closing position. */
export interface CloseToken {
  /** Kind tag. */
  readonly k: "x";
}

/** A node without content, such as an image or a hard break. */
export interface LeafToken {
  /** Kind tag. */
  readonly k: "l";
  /** Node type name. */
  readonly t: string;
  /** Node attribute and mark keys. */
  readonly a: TokenAttrs;
  /** Whether the node is inline, which decides whether marks apply to it. */
  readonly i: boolean;
}

/**
 * One position of the linear model. Token index equals ProseMirror position:
 * open and close tokens are the node boundaries, leaves and code units one each.
 */
export type Token = CharToken | OpenToken | CloseToken | LeafToken;

/** Attribute patch: a value sets a key, `null` removes it. */
export type Patch = Readonly<Record<string, unknown>>;

/** Keeps `retain` tokens, optionally patching the keys that apply to each. */
export interface RetainOp {
  /** Number of tokens kept. */
  readonly retain: number;
  /** Patch applied to every token in the run where its keys apply. */
  readonly patch?: Patch | undefined;
}

/** Inserts tokens at the current position. */
export interface InsertOp {
  /** Inserted tokens. */
  readonly insert: readonly Token[];
}

/** Removes `delete` tokens at the current position. */
export interface DeleteOp {
  /** Number of tokens removed. */
  readonly delete: number;
  /**
   * Whether the run removes at least one whole node: an open token with its
   * close, or a block leaf. Such a deletion takes a concurrent insert strictly
   * inside it; deleting text, or only a paragraph boundary, keeps it.
   */
  readonly structural?: true | undefined;
  /**
   * What the run removes: node boundaries and leaves as tokens, runs of
   * characters as counts. Transformation reads it to apply removed
   * boundaries in pairs and to restore a removed boundary when needed.
   */
  readonly shape: readonly ShapeItem[];
}

/** Part of a deletion's shape: a boundary or leaf token, or a number of characters. */
export type ShapeItem = number | OpenToken | CloseToken | LeafToken;

/** One component of a delta. */
export type Op = RetainOp | InsertOp | DeleteOp;

/** A change to a whole document: token operations plus document attributes. */
export interface Delta {
  /** Token operations, ending with an implicit retain of the rest. */
  readonly ops: readonly Op[];
  /** Patch of the flattened document-node attributes. */
  readonly root?: Patch | undefined;
}

/** Decides whether a flattened attribute key belongs on a token, with the schema facts type changes need. */
export interface KeyApplicability {
  /**
   * Tells whether a key belongs on a token.
   *
   * @param token - Token.
   * @param key - Flattened key, or the type key of an open token.
   * @returns Whether the key applies.
   */
  (token: Token, key: string): boolean;
  /** Textblock types; an open token of one can change to another in place. */
  readonly textblocks?: ReadonlySet<string> | undefined;
  /** Changes an open token's type, dropping node attributes the new type does not declare. */
  readonly retype?: ((token: OpenToken, type: string) => OpenToken) | undefined;
  /** Tells whether a node type allows a mark on its inline content. */
  readonly allowsMark?: ((parent: string, mark: string) => boolean) | undefined;
  /** Keyed arrays declared for document attributes, by attribute name (proposal 5.6). */
  readonly rootKeyed?: ReadonlyMap<string, KeyedPaths> | undefined;
}

/**
 * Keyed arrays a document attribute declares: path inside the attribute,
 * with `*` for an element of an enclosing keyed array, to the id field of
 * its elements. An attribute with a declaration splits no other array.
 */
export type KeyedPaths = ReadonlyMap<string, string>;

/** Where an editor transaction changed content, from its own step maps. */
export interface DiffHints {
  /** Change starts in the document before. */
  readonly before: readonly number[];
  /** Change starts in the document after. */
  readonly after: readonly number[];
  /**
   * Ranges the steps edited, as `[from, to]` pairs in the document before
   * and the document after, sorted and not overlapping; absent when a step
   * of unknown kind leaves its range open.
   */
  readonly ranges?: { readonly before: readonly (readonly [number, number])[]; readonly after: readonly (readonly [number, number])[] } | undefined;
}
