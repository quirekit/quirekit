/** One attribute with its resolved namespace. */
export interface XmlAttribute {
  /** Namespace URI; empty for unprefixed attributes. */
  readonly namespace: string;
  /** Local name without prefix. */
  readonly local: string;
  /** Name as written in the document. */
  readonly qname: string;
  /** Entity-decoded value. */
  readonly value: string;
}

/** Character data, merged from text and CDATA sections. */
export interface XmlText {
  /** Node discriminator. */
  readonly kind: "text";
  /** Decoded character data. */
  readonly value: string;
}

/** One element with namespace-resolved name and ordered children. */
export interface XmlElement {
  /** Node discriminator. */
  readonly kind: "element";
  /** Namespace URI; empty when the element is in no namespace. */
  readonly namespace: string;
  /** Local name without prefix. */
  readonly local: string;
  /** Name as written in the document. */
  readonly qname: string;
  /** Attributes in document order, including namespace declarations. */
  readonly attributes: readonly XmlAttribute[];
  /** Child elements and character data in document order; comments are dropped. */
  readonly children: readonly XmlNode[];
}

/** Any retained child node. */
export type XmlNode = XmlElement | XmlText;

/** Outcome of parsing one XML part. */
export interface XmlParseResult {
  /** Root element, absent when the text is not well-formed. */
  readonly root?: XmlElement;
  /** Well-formedness, entity and namespace errors in discovery order. */
  readonly errors: readonly string[];
}
