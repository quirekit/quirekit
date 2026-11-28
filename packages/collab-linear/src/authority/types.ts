import type { ReconcileContext, Reconciled, Reconciler, Repairer, Validator, ValidatorContext, ValidatorScope } from "@quirekit/collab-contract";
import type { Node } from "@quirekit/pm-model";
import type { Plugin, Transaction } from "@quirekit/pm-state";
import type { ActivityHint, EntryFacts } from "../records/types";
import type { RootStrategy } from "../tokens/root/strategy";
import type { Delta } from "../types";

export type { ReconcileContext, Reconciled, Reconciler, Repairer, Validator, ValidatorContext, ValidatorScope };

/**
 * One accepted change in server order: one version of the document. The
 * client's change and the authority's corrections of it (reconciliation,
 * plugin normalization, repair) form one entry, so no version holds the
 * change without its corrections.
 */
export interface LogEntry {
  /** Client that made the change. */
  readonly client: string;
  /** Client-local sequence number. */
  readonly seq: number;
  /** Change rebased onto the previous entry. */
  readonly delta: Delta;
  /** The authority's corrections, applied after `delta`. */
  readonly repair?: Delta | undefined;
}

/** One unconfirmed change sent by a client. */
export interface Change {
  /** Client-local sequence number, increasing. */
  readonly seq: number;
  /** Change in the client's frame. */
  readonly delta: Delta;
  /** Whether the change undoes or redoes earlier work; the server then refuses it rather than let it take others' content. */
  readonly undo?: true | undefined;
  /** The editor's hint for the collaboration record; never decides the change. */
  readonly activity?: ActivityHint | undefined;
}

/** A client's batch of unconfirmed changes. */
export interface Submission {
  /** Client id. */
  readonly client: string;
  /** Actor the host authenticated; validators read it to enforce per-person rules such as editable ranges. */
  readonly actor?: string | undefined;
  /** Number of log entries the changes were made on top of. */
  readonly version: number;
  /** Changes in authoring order. */
  readonly changes: readonly Change[];
}

/** Outcome of a submission. */
export interface SubmitResult {
  /** Sequence numbers accepted, in order. */
  readonly accepted: readonly number[];
  /** First rejected change; later ones in the batch were not processed. Without one, changes missing from `accepted` were left over the budget. */
  readonly rejected?: { readonly seq: number; readonly reason: string } | undefined;
  /** Authority version after the submission; the client catches up to it before submitting again. */
  readonly version: number;
  /**
   * Set when nothing was processed because the submission was made without
   * the client's own accepted changes; the client catches up and submits again.
   */
  readonly stale?: true | undefined;
}

/** Processing budget of one evaluation (R9). */
export interface EvaluationBudget {
  /** @returns Whether the batch used its budget; checked after each accepted change. */
  spent(): boolean;
}

/** A decided submission that has not changed the authority yet. */
export interface Evaluation {
  /** Outcome to report once committed. */
  readonly result: SubmitResult;
  /** Entries the commit appends, in order. */
  readonly entries: readonly LogEntry[];
  /** Version the evaluation was made at; a commit at another version is refused. */
  readonly base: number;
  /** What each entry changed, when the authority records (`records: true`). */
  readonly facts?: readonly EntryFacts[] | undefined;
  /** Applies the entries and their effects; only `Authority.commit` calls it. */
  readonly apply: () => void;
}

/** Authority configuration. */
export interface AuthorityOptions {
  /** Domain checks every accepted document passes. */
  readonly validators?: readonly Validator[] | undefined;
  /** Domain repairs tried, in order, when a candidate fails a check. */
  readonly repairers?: readonly Repairer[] | undefined;
  /** Corrections of concurrent changes, applied in order before the plugins. */
  readonly reconcilers?: readonly Reconciler[] | undefined;
  /** Feature plugins whose filters and follow-up transactions apply to every change, as in an editor. */
  readonly plugins?: readonly Plugin[] | undefined;
  /** Whether evaluations also report what each entry changed, for collaboration records (11.1). */
  readonly records?: boolean | undefined;
  /**
   * Marks the transactions the authority runs through the plugins, as a
   * client marks the results it applies, so plugins that act on who makes a
   * change, such as tracked changes, treat them as collaboration.
   */
  readonly mark?: ((transaction: Transaction) => Transaction) | undefined;
  /**
   * Strategy of document attributes no feature declares (proposal 5.6).
   * `checked`, the default, refuses a write made without seeing a concurrent
   * write of the same attribute, so a forgotten declaration shows as a
   * conflict instead of a silent overwrite.
   */
  readonly undeclaredRoots?: RootStrategy | undefined;
}

/** What one change touched, for choosing the validators to run. */
export interface Touched {
  /** Node types inserted, deleted or patched. */
  readonly nodes: Set<string>;
  /** Node attributes set on inserted or deleted nodes, or patched. */
  readonly attrs: Set<string>;
  /** Marks on inserted or deleted content, or patched. */
  readonly marks: Set<string>;
  /** Document attributes patched. */
  readonly root: Set<string>;
  /** Types of the nodes around inserts and deletes. */
  readonly within: Set<string>;
}
