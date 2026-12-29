import type { Attrs, Mark, Node, Step, Transaction, Transform } from "@quirekit/pm";
import type { WordNodeRevisionAttrs } from "../model";
import type { WordRevisionInsideSocket } from "./inside-types";
import type { WordRevisionTableSocket } from "./table-types";

/** What a former value is of; the names are the revision standard's (§17.13.5.29–.37). */
export type WordRevisionProperty =
  | "text" | "paragraph" | "numbering" | "section" | "table" | "grid" | "row" | "cell" | "merge";

/** Everything one extension registers for revisions, returned by `addWordRevisionSockets()`. Record keys are node names. */
export interface WordRevisionSockets {
  /** Where insertion and deletion marks land on content nodes. */
  readonly content?: Readonly<Record<string, WordRevisionContentSocket>> | undefined;
  /** How containers join when a paragraph mark between them goes; containers not listed never join. */
  readonly paragraphMark?: Readonly<Record<string, WordRevisionParagraphMarkSocket>> | undefined;
  /** Which attributes and marks keep a former value. */
  readonly properties?: readonly WordRevisionPropertySocket[] | undefined;
  /** Conversion between the editor's table and the standard grid; only tables register it. */
  readonly table?: WordRevisionTableSocket | undefined;
  /** Nodes that are container shells, or hold shells in an attribute. */
  readonly shell?: Readonly<Record<string, WordRevisionShellSocket>> | undefined;
  /** Objects that list and decide the revisions inside themselves. */
  readonly inside?: Readonly<Record<string, WordRevisionInsideSocket>> | undefined;
  /**
   * Document attributes that are tables of definitions, such as numbering definitions. The standard has no revision
   * marks for them: a step that only adds entries goes with the edit that references them, while changing or removing an
   * entry is not recorded. Only list a table whose unreferenced entries change nothing the document shows.
   */
  readonly tables?: readonly string[] | undefined;
  /**
   * Document attributes the standard has no revision marks for, such as document properties and variables: a change takes
   * effect with a notice, and an AI's edit is not refused for it.
   */
  readonly unmarked?: readonly string[] | undefined;
  /** Records of changes that are neither content nor a property of a node, such as former values a file keeps in a definition. */
  readonly records?: readonly WordRevisionRecordsSocket[] | undefined;
  /** Content kept apart from the nodes that name it, such as the text of notes and text boxes; one extension registers it. */
  readonly resources?: WordRevisionResourceSocket | undefined;
  /** Text marks the standard keeps no former value of, such as links: a change of one records the text as replaced. */
  readonly replacing?: readonly WordRevisionReplacingSocket[] | undefined;
  /** Nodes that may be locked, such as content controls: why the changes they hold or their own cannot be decided. */
  readonly locks?: Readonly<Record<string, WordRevisionLockSocket>> | undefined;
  /**
   * Nodes whose content keeps no revisions of its own, such as the text of a comment (§17.13.4.2): edits in them take effect
   * without a record or notice, and marks a file put there are kept as they are but neither listed nor decided.
   */
  readonly untracked?: Readonly<Record<string, WordRevisionUntrackedSocket>> | undefined;
  /**
   * Keys that keep what a file wrote and tell no formatting, such as a copy of the source markup: left out wherever
   * values are compared, as attributes of a mark and as keys of a property's value.
   */
  readonly kept?: readonly string[] | undefined;
  /** Where paragraphs keep the text formatting of their mark and how a decision settles it; one extension registers it. */
  readonly paragraphMarkFormat?: WordRevisionParagraphMarkFormatSocket | undefined;
}

/** The text formatting of a paragraph mark (§17.13.5.30), which a paragraph keeps in one of its attributes. */
export interface WordRevisionParagraphMarkFormatSocket {
  /** Paragraph attribute that keeps it. */
  readonly attribute: string;
  /**
   * @param value - The attribute's value.
   * @returns The formatting of the mark now, as marks `{ type, attrs }`.
   */
  readonly current: (value: unknown) => unknown;
  /**
   * @param value - The attribute's value.
   * @param verdict - The decision on its change.
   * @returns The value with the change settled, or the same value when it keeps none.
   */
  readonly settle: (value: unknown, verdict: "accept" | "reject") => unknown;
}

/** Content that keeps no revisions of its own. */
export interface WordRevisionUntrackedSocket {
  /** Clause of the standard, or the Word behavior, it follows. */
  readonly clause: string;
  /** @param node - A node of the registered type. @returns Whether it is such content; every one is when absent. */
  readonly holds?: ((node: Node) => boolean) | undefined;
}

/**
 * @param node - A node of the document as it is before the decision.
 * @returns What of it is locked, or null when nothing is.
 */
export type WordRevisionLockSocket = (node: Node) => WordRevisionLock | null;

/** What a locked node keeps from being decided. */
export interface WordRevisionLock {
  /** Why the changes inside it cannot be decided while its content is locked; null when the content can change. */
  readonly content: string | null;
  /** Why its own insertion or deletion, and its shell's, cannot be decided while it cannot go; null when it can. */
  readonly node: string | null;
}

/**
 * Text marks whose change is recorded as the text deleted and inserted again with the new mark. Text of one's own pending
 * insertion takes the change directly, text pending deletion keeps its mark, and objects take it directly with a notice.
 */
export interface WordRevisionReplacingSocket {
  /** Mark names. */
  readonly marks: readonly string[];
  /** Clause of the standard the replacement follows. */
  readonly clause: string;
  /**
   * What the marks are, such as `link`, which a review card names in its own language when only the mark changed; absent
   * to show such a change as text replaced.
   */
  readonly subject?: string | undefined;
  /** @param mark - The mark on the text afterwards. @returns What a review card shows of it, such as a link's address; null for nothing. */
  readonly value?: ((mark: Mark) => string | null) | undefined;
}

/**
 * Records only the owning extension can decide. They are listed one entry for each change number and stay as they are
 * until then; edits never make any.
 */
export interface WordRevisionRecordsSocket {
  /** Attribute holding a record, a list of them, or an object of them. */
  readonly attribute: string;
  /** Nodes with the attribute; the document itself for one with no place in the text. */
  readonly nodes: readonly string[];
  /** Clause of the standard the marks follow. */
  readonly clause: string;
  /**
   * Says what a change is about, for a review card to put into words with the kind of the record, such as the level of a
   * list.
   *
   * @param record - One of the records.
   * @param holder - Node holding it, or the document.
   * @returns What it is about, or null when the kind says it all.
   */
  readonly subject?: ((record: Readonly<Record<string, unknown>>, holder: Node) => string | null) | undefined;
  /**
   * Decides records of one node on the transaction. It adds or removes no content.
   *
   * @param tr - Transaction to write to.
   * @param pos - Position before the node, or null for the document.
   * @param changeIds - The change numbers to decide; those of other nodes among them are none of its business.
   * @param verdict - Accept or reject.
   * @returns Changes it could not decide, with the reason.
   */
  readonly decide: (tr: Transform, pos: number | null, changeIds: ReadonlySet<string>, verdict: "accept" | "reject") => readonly WordRevisionRecordSkipped[];
}

/** A change a records socket could not decide. */
export interface WordRevisionRecordSkipped {
  /** Its change number. */
  readonly changeId: string;
  /** Why. */
  readonly reason: string;
}

/** Content that nodes only name. It shows nothing by itself, so it has no marks and follows the nodes that name it. */
export interface WordRevisionResourceSocket {
  /**
   * @param step - A step of an edit.
   * @param doc - The document before the step.
   * @returns Whether the step only adds such content: it is written as it is and goes with the edit naming it.
   */
  readonly adds: (step: Step, doc: Node) => boolean;
  /**
   * @param step - A step of an edit.
   * @param doc - The document before the step.
   * @returns For each piece of such content a step changes, whether a node names it; empty for a step that does anything
   *   else. A change of what only the editing person's own pending objects name goes into their insertion.
   */
  readonly changes?: ((step: Step, doc: Node) => readonly ((node: Node) => boolean)[]) | undefined;
  /**
   * Takes away, in the same transaction, the content whose last use a decision removed.
   *
   * @param tr - The transaction the decision was carried out in.
   */
  readonly settle: (tr: Transaction) => void;
}

/** Where a content node's insertion or deletion mark lands; the names are the reader's landing table. */
export interface WordRevisionContentSocket {
  /** Whole node, its content inwards, or not recorded at all. */
  readonly landing: "whole" | "inward" | "unrecorded";
  /** ISO/IEC 29500-1 clause, or the number of the Word measurement it follows. */
  readonly clause: string;
  /** Whether formatting reaches the node: "none" for one that shows nothing, which tracked formatting skips. Default "recorded". */
  readonly formatting?: "recorded" | "none" | undefined;
  /**
   * For one end of a range, the node at its other end; the two ends of one range share an `id`. An edit that takes only
   * one end of a range marked whole, such as a field across paragraphs, leaves both unmarked.
   */
  readonly other?: string | undefined;
}

/** How a container joins the one after it once the paragraph mark between them goes. */
export interface WordRevisionParagraphMarkSocket {
  /**
   * @param left - Attributes of the container before the mark.
   * @param right - Attributes of the container after it.
   * @returns Attributes of the joined container, or null when the two do not join.
   */
  readonly joined: (left: Attrs, right: Attrs) => Attrs | null;
  /**
   * @param attrs - Attributes of the container.
   * @returns Its attributes once a separately kept empty end paragraph goes, or null when it has none.
   */
  readonly withoutEnd?: ((attrs: Attrs) => Attrs | null) | undefined;
  /**
   * @param container - The container.
   * @returns The paragraph it needs at its end when its last block, such as a table, cannot end it, or null when it needs none.
   */
  readonly ending?: ((container: Node) => Node | null) | undefined;
}

/** Attributes or text marks that keep their former value when changed with tracking on. */
export interface WordRevisionPropertySocket {
  /** Standard kind, which decides the `w:*PrChange` it is written as. */
  readonly of: WordRevisionProperty;
  /**
   * Nodes that carry the attributes, "text" for text marks, or "paragraphs" for every textblock of the schema, which
   * only a property kept as a node may use.
   */
  readonly nodes: readonly string[] | "text" | "paragraphs";
  /** Attribute names, text mark names, or the standard name a node stands for; others change without a record. */
  readonly fields: readonly string[];
  /** Key of `before` each field is kept under, when it is not the field's name. */
  readonly keys?: Readonly<Record<string, string>> | undefined;
  /**
   * Writes a former value back on a node, for one that keeps more than its fields, such as what a file wrote that the
   * editor does not know. Without this, each field the value has is written back.
   *
   * @param attrs - Attributes of the node now.
   * @param before - The former value of its record.
   * @returns Attributes of the node with the former value.
   */
  readonly restored?: ((attrs: Attrs, before: Attrs) => Attrs) | undefined;
  /** A standard property the editor keeps as a node. */
  readonly asNode?: WordRevisionPropertyAsNode | undefined;
}

/** A standard property the editor represents as a wrapping node, such as two lines in one or a quote around paragraphs. */
export interface WordRevisionPropertyAsNode {
  /** Node name. */
  readonly node: string;
  /** Which of the socket's fields it stands for. */
  readonly field: string;
  /** @param node - Wrapping node. @returns The property value it stands for. */
  readonly value: (node: Node) => unknown;
  /** @param value - Property value. @returns Attributes of the wrapping node, or null when no node is needed. */
  readonly attrs: (value: unknown) => Attrs | null;
  /** @param left - Earlier node. @param right - Later node. @returns Whether the two may become one. */
  readonly same: (left: Node, right: Node) => boolean;
  /** Where a property kept as a node around text, such as two lines in one, is written in a former formatting. */
  readonly former?: WordRevisionFormerPlacement;
}

/** How a property kept as a node around text sits among the marks, as JSON, that a former formatting lists. */
export interface WordRevisionFormerPlacement {
  /**
   * @param marks - Marks of the text as JSON.
   * @param value - The property's value.
   * @returns The marks carrying the value.
   */
  readonly put: (marks: readonly WordRevisionFormerMark[], value: unknown) => WordRevisionFormerMark[];
  /**
   * @param marks - Marks of a former formatting.
   * @returns The marks without the property, and its value, null when they carry none.
   */
  readonly take: (marks: readonly WordRevisionFormerMark[]) => { readonly marks: WordRevisionFormerMark[]; readonly value: unknown };
}

/** A mark as JSON, the way a former formatting keeps it. */
export interface WordRevisionFormerMark {
  /** Mark type. */
  readonly type: string;
  /** Mark attributes. */
  readonly attrs?: Readonly<Record<string, unknown>> | undefined;
}

/** A container shell: the node itself, or shells held in its attributes. Shell insertions and deletions are always recorded. */
export type WordRevisionShellSocket = (
  | { /** The node is the shell. */ readonly is: "node" }
  | WordRevisionAttachedShellSocket
) & {
  /**
   * What the shell is, such as `content-control`, which a review card names in its own language when a change only adds
   * or takes away the shell; absent to name it as an insertion or deletion alone.
   */
  readonly subject?: string | undefined;
};

/** Shells kept in a node's attributes, such as a content control around table rows. */
export interface WordRevisionAttachedShellSocket {
  /** The shells sit in an attribute. */
  readonly is: "attached";
  /** @param node - Node holding the shells. @returns Its shells from the outside in. */
  readonly read: (node: Node) => readonly WordRevisionShellLayer[];
  /** @param node - Node holding the shells. @param layers - Shells to keep. @returns Its attributes with only them. */
  readonly write: (node: Node, layers: readonly WordRevisionShellLayer[]) => Attrs;
}

/** One shell held in an attribute. */
export interface WordRevisionShellLayer {
  /** Identity of the layer, the same before and after a read and write. */
  readonly key: string;
  /** The node itself, or the first to last of its children it wraps, both included. */
  readonly covers: "self" | readonly [first: number, last: number];
  /** The layer's own revision, or null. */
  readonly mark: WordNodeRevisionAttrs | null;
}
