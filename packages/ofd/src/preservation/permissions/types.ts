/** Declared document permissions; absent fields take the standard default (allowed). */
export interface OFDDocumentPermissions {
  /** Whether content may be edited. */
  readonly edit: boolean;
  /** Whether annotations may be added. */
  readonly annot: boolean;
  /** Whether the document may be exported to other formats. */
  readonly export: boolean;
  /** Whether the document may be signed. */
  readonly signature: boolean;
  /** Whether watermarks may be added. */
  readonly watermark: boolean;
  /** Whether screenshots may be taken; a host can only honour it outside the browser. */
  readonly printScreen: boolean;
  /** Whether the document may be printed. */
  readonly print: boolean;
  /** Most copies that may be printed; absent for no limit (`Copies` of -1 or not given). */
  readonly printCopies?: number;
  /** Whether the document declares a validity period, which needs a host policy. */
  readonly validPeriod: boolean;
  /** Start of the validity period, as written. */
  readonly validFrom?: string;
  /** End of the validity period, as written. */
  readonly validUntil?: string;
}

/** Declares the document read-only through its standard permissions, optionally still allowing annotations. */
export interface OFDRestrictEditingChange {
  /** Permission operation. */ readonly type: "restrict-editing";
  /** Document entry. */ readonly documentPath: string;
  /** Whether annotations stay allowed. */ readonly annotations: boolean;
  /** Other permissions to deny on a read-only copy. Omitted permissions keep their declarations. */
  readonly additionalDenials?: readonly ("Export" | "Signature" | "Watermark")[];
}
