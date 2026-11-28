/** Which judgement source produced a conformance issue. */
export type ConformanceSource = "xml" | "xsd" | "clause";

/** One place where a package part departs from GB/T 33190-2016. */
export interface ConformanceIssue {
  /** Judgement source: XML well-formedness, the appendix XSD, or a body clause. */
  readonly source: ConformanceSource;
  /** Stable rule identifier, for example `xsd:unexpected-element`. */
  readonly rule: string;
  /** Package entry path of the offending part. */
  readonly part: string;
  /** Element path inside the part, such as `/Page/Content/Layer[1]/TextObject[3]`. */
  readonly path: string;
  /**
   * Context key shared by every occurrence of the same deviation,
   * such as `Page>Template` or `TextObject@DeltaX`.
   */
  readonly context: string;
  /** Standard location the rule enforces, such as `Page.xsd` or `表 45`. */
  readonly basis: string;
  /** Human-readable explanation in Chinese. */
  readonly message: string;
  /** `ID` attribute of the nearest enclosing element, when present. */
  readonly objectId?: string;
}

/** Conformance result for one package entry. */
export interface ConformancePartReport {
  /** Package entry path. */
  readonly part: string;
  /** Root element local name, or undefined for non-XML entries. */
  readonly root?: string;
  /** Appendix schema used for the structural check, when one applies. */
  readonly schema?: string;
  /** Why the entry was not checked against a schema, when it was not. */
  readonly skipped?: string;
}

/** Complete conformance result for one OFD package. */
export interface ConformanceReport {
  /** Every package entry with the schema chosen for it. */
  readonly parts: readonly ConformancePartReport[];
  /** Every issue in deterministic discovery order. */
  readonly issues: readonly ConformanceIssue[];
}
