/** Literal cell text passed to a proofing provider without workbook coordinates. */
export interface WorkbookProofingText {
  /** Request-local key pairing a result with the original text. */
  readonly id: string;
  /** Exact authored UTF-16 text. */
  readonly text: string;
}

/** One suggested correction anchored into an original cell value. */
export interface WorkbookProofingFinding {
  /** Key of the checked text entry. */
  readonly id: string;
  /** First code unit of the exact source snippet. */
  readonly start: number;
  /** Nonempty text at that offset. */
  readonly before: string;
  /** Available replacements, best first. Omitted entries may load suggestions on demand. */
  readonly alternatives?: readonly string[] | undefined;
  /** Short explanation of a correction. */
  readonly reason?: string | undefined;
}
