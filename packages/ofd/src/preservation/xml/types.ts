/** One attribute and its original quoted value interval. */
export interface SourceAttribute {
  /** Decoded attribute value. */
  readonly value: string;
  /** UTF-16 start inside the original XML string. */
  readonly start: number;
  /** Exclusive UTF-16 end before the closing quote. */
  readonly end: number;
  /** Start of the complete attribute, including its name. */
  readonly outerStart: number;
  /** Exclusive end after the closing quote. */
  readonly outerEnd: number;
}

/** One character-data interval in the original XML. */
export interface SourceRange {
  /** Inclusive UTF-16 offset. */
  readonly start: number;
  /** Exclusive UTF-16 offset. */
  readonly end: number;
}

/** Character data with its original XML encoding context. */
export interface SourceTextRange extends SourceRange {
  /** Whether this interval is inside retained CDATA delimiters. */
  readonly cdata: boolean;
}

/** Replacement relative to the original retained XML string. */
export interface SourceEdit extends SourceRange {
  /** XML-safe lexical replacement. */
  readonly value: string;
}

/** XML element with namespace identity and retained lexical attribute locations. */
export interface SourceElement {
  /** Start of the complete original element. */
  readonly outerStart: number;
  /** Exclusive end of the complete original element, resolved while scanning. */
  outerEnd: number;
  /** Start of the closing tag, or end of a self-closing element. */
  closeAt: number;
  /** Original immediate parent for safe same-layer structural changes. */
  readonly parent: SourceElement | undefined;
  /** Qualified source name. */
  readonly name: string;
  /** Local element name. */
  readonly localName: string;
  /** Resolved namespace URI. */
  readonly namespace: string;
  /** Attributes keyed by their exact qualified names. */
  readonly attributes: ReadonlyMap<string, SourceAttribute>;
  /** Child elements in source order. */
  readonly children: SourceElement[];
  /** Position before the opening tag's closing delimiter for attribute insertion. */
  readonly insertAt: number;
  /** Offset immediately after the original opening tag. */
  readonly contentAt: number;
  /** Whether the original opening tag closes the element itself. */
  readonly selfClosing: boolean;
  /** Direct character data intervals, excluding comments and CDATA delimiters. */
  readonly textRanges: SourceTextRange[];
  /** Direct character data, with XML entities decoded. */
  text: string;
}

/** Internal lexical XML representation; never returned to an editor consumer. */
export interface SourceXml {
  /** Original UTF-8 text including any BOM and original newlines. */
  readonly text: string;
  /** Root element. */
  readonly root: SourceElement;
}

/** One markup token located in the original source string. */
export interface SourceToken {
  /** Start offset, including the opening angle bracket. */
  readonly start: number;
  /** Exclusive end offset. */
  readonly end: number;
  /** Exact source token. */
  readonly raw: string;
}
