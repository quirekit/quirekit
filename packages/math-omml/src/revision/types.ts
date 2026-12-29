/** What one revision inside a formula did: added or removed content, or changed character formatting (`w:rPrChange`). */
export type FormulaRevisionKind = "insertion" | "deletion" | "format";

/** Who made one revision inside a formula, and when. */
export interface FormulaRevision {
  /** What the revision did. */
  readonly kind: FormulaRevisionKind;
  /** Tells the revisions of one formula apart. */
  readonly key: string;
  /** `w:id`, when written. */
  readonly id: string | null;
  /** `w:author`, when written. */
  readonly author: string | null;
  /** `w:date`, when written. */
  readonly date: string | null;
}

/** One connected change inside a formula. */
export interface FormulaChange {
  /** Revision the change belongs to. */
  readonly revision: FormulaRevision;
  /** Undecided insertion the deleted content came in with, or null. */
  readonly insertion: FormulaRevision | null;
  /** Added or removed content; empty for formatting. */
  readonly latex: string;
  /** Whether the formula starts with it. */
  readonly first: boolean;
  /** Whether the formula ends with it; one inside the last structure does not count. */
  readonly last: boolean;
}

/** Decides one revision by its key: accept, reject, or undefined to leave it pending. */
export type FormulaRevisionDecision = (key: string) => boolean | undefined;
