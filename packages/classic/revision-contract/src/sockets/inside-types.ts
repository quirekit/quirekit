import type { Attrs, Node } from "@quirekit/pm";

/** Who made one revision an object keeps inside itself, and when. */
export interface WordRevisionInnerIdentity {
  /** Stable identity. */
  readonly changeId: string;
  /** `w:id`, when the source had one. */
  readonly sourceId: string | null;
  /** Reviewer name, when known. */
  readonly reviewerName: string | null;
  /** Time of the change, when known. */
  readonly createdAt: string | null;
}

/** One revision inside an object, such as content added within a formula. */
export interface WordRevisionInnerEntry extends WordRevisionInnerIdentity {
  /** What it did inside the object. */
  readonly kind: "insertion" | "deletion" | "format";
  /** Undecided insertion the deleted content came in with, or null. */
  readonly insertion: WordRevisionInnerIdentity | null;
  /** Content to show, or a name for what it is in. */
  readonly text: string;
  /**
   * Whether it starts the object and the object's edge does not end a change, as with a formula: a change of the same kind
   * and person right before the object goes on in it, and Word lists both as one.
   */
  readonly continues?: boolean | undefined;
  /** Whether it ends the object, so that a change of the same kind and person right after the object goes on from it. */
  readonly ends?: boolean | undefined;
}

/** One piece of content after recording; the controller adds the marks. */
export interface WordRevisionRecordedPiece {
  /** Nodes of the piece. */
  readonly nodes: readonly Node[];
  /** Mark it carries, if any. */
  readonly mark?: "inserted" | "deleted" | undefined;
}

/** An object that lists and decides the revisions inside itself. */
export interface WordRevisionInsideSocket {
  /** @param node - The object. @returns Its inner revisions in reading order. */
  readonly read: (node: Node) => readonly WordRevisionInnerEntry[];
  /**
   * @param node - The object.
   * @param decide - Verdict for an inner revision by change id, if decided.
   * @returns Attributes to change, null when nothing is left of it, or undefined when nothing changed.
   */
  readonly settle: (node: Node, decide: (changeId: string) => "accept" | "reject" | undefined) => Attrs | null | undefined;
  /**
   * Takes away the revision marks the object keeps that hold nothing to bring back and have no entry in the review, such
   * as what a field's number read before. Only deciding every change of the document does, whichever way.
   *
   * @param node - The object, its inner revisions decided.
   * @returns Attributes to change, or undefined when it keeps none.
   */
  readonly clear?: ((node: Node) => Attrs | undefined) | undefined;
  /**
   * How an object whose content changed in place is recorded. A single piece without a mark is the object holding the
   * change inside itself, such as new code beside the old in a field. An AI's change is not asked about, as the marks
   * inside an object do not tell an AI from a person.
   *
   * @param before - The object before.
   * @param after - The object after.
   * @param by - Identity to write inner revisions with.
   * @returns The pieces it becomes, or null when it keeps no record of this change, which then takes effect as it is.
   */
  readonly record?: ((before: Node, after: Node, by: WordRevisionInnerIdentity) => readonly WordRevisionRecordedPiece[] | null) | undefined;
  /** @param node - The object. @returns What the review list shows for the whole object. */
  readonly text: (node: Node) => string;
  /** Whether the object draws its own insertions and deletions, leaving only the change bar. */
  readonly drawn?: boolean | undefined;
}
