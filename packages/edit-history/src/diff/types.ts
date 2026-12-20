/** A changed region between two line lists, as half-open line index ranges. */
export interface LineHunk {
  /** First replaced line of the old list. */
  readonly fromA: number;
  /** End of the replaced lines in the old list. */
  readonly toA: number;
  /** First inserted line of the new list. */
  readonly fromB: number;
  /** End of the inserted lines in the new list. */
  readonly toB: number;
}

/** One run of an inline diff. */
export interface InlineDiffPart {
  /** Unchanged, deleted or inserted text. */
  readonly type: "same" | "delete" | "insert";
  /** Literal text of the run. */
  readonly text: string;
}
