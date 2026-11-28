import type { Node, Schema } from "@quirekit/pm-model";
import { EditorState } from "@quirekit/pm-state";
import { applyToDocument } from "../delta/window";
import { evaluateCandidate, type CandidateRules } from "./candidate";
import { auditDocument } from "./audit";
import { entryFacts } from "../records/facts";
import type { EntryFacts } from "../records/types";
import { checkedRootConflict, type RootStrategy } from "../tokens/root/strategy";
import { STALE_OBJECT } from "./checked";
import { entryDeltas, rebaseChange } from "./rebase";
import type { AuthorityOptions, Evaluation, EvaluationBudget, LogEntry, SubmitResult, Submission } from "./types";

/** Reason given when an undo or redo would take content others inserted concurrently. */
export const UNDO_CONFLICT = "undo-conflict";

/**
 * In-memory central authority. It orders changes, rebases late ones over
 * what was accepted since their base version, normalizes them through the
 * feature plugins when it has them, and only accepts a result that is
 * schema-valid and passes every validator, possibly after a repair. A
 * rejected change also stops the rest of its batch, which the client
 * rebases and sends again.
 */
export class Authority {
  private readonly log: LogEntry[] = [];
  private readonly lastSeq = new Map<string, number>();
  // Identities renamed per client, with the log length at which the client has seen the rename.
  private readonly renames = new Map<string, { readonly identity: string; readonly seenAt: number }[]>();
  private current: Node;
  private state: EditorState | undefined;
  private readonly rules: CandidateRules;
  private start: number;
  private readonly records: boolean;
  private readonly undeclaredRoots: RootStrategy;

  /**
   * Creates an authority.
   *
   * @param schema - Document schema.
   * @param doc - Initial document.
   * @param options - Validators, repairers, reconcilers and the feature plugins that normalize every change.
   * @param version - Version of `doc`, when the authority starts from a stored snapshot.
   */
  constructor(schema: Schema, doc: Node, options: AuthorityOptions = {}, version = 0) {
    this.current = doc;
    this.start = version;
    this.records = options.records === true;
    this.undeclaredRoots = options.undeclaredRoots ?? "checked";
    this.rules = { schema, validators: options.validators ?? [], repairers: options.repairers ?? [], reconcilers: options.reconcilers ?? [], mark: options.mark };
    this.state = options.plugins === undefined ? undefined : EditorState.create({ doc, plugins: [...options.plugins] });
  }

  /**
   * Restores entries that were already accepted and stored, as when a room
   * loads: appends and applies them without evaluating them again.
   *
   * @param entries - Stored entries following the current version, in order.
   */
  replay(entries: readonly LogEntry[]): void {
    for (const entry of entries) {
      let doc = this.current;
      for (const delta of entryDeltas(entry)) doc = applyToDocument(this.rules.schema, doc, delta);
      this.log.push(entry); this.lastSeq.set(entry.client, entry.seq); this.current = doc;
    }
    if (this.state !== undefined && entries.length > 0) this.state = EditorState.create({ doc: this.current, plugins: this.state.plugins });
  }

  /** @param version - First version still served, once older entries are in a stored snapshot and out of retention (R12). */
  trim(version: number): void {
    const drop = Math.min(Math.max(0, version - this.start), this.log.length);
    this.log.splice(0, drop);
    this.start += drop;
  }

  /** @returns First version whose following entries are still held. */
  get first(): number { return this.start; }

  /** @param before - Document of the previous snapshot. @returns Why the current document fails its whole check (4.1), or null. */
  audit(before: Node): string | null { return auditDocument(this.current, before, this.rules.validators); }

  /** Current version: the number of accepted changes. */
  get version(): number {
    return this.start + this.log.length;
  }

  /** Current authoritative document. */
  get doc(): Node {
    return this.current;
  }

  /**
   * Accepted changes after a version.
   *
   * @param version - Version the caller has.
   * @returns Entries in order.
   */
  since(version: number): readonly LogEntry[] {
    if (version < this.start) throw new Error("history-unavailable");
    return this.log.slice(version - this.start);
  }

  /**
   * Receives a client's unconfirmed changes and accepts them at once.
   *
   * @param submission - Client, base version and ordered changes.
   * @returns Accepted sequence numbers and the first rejection, if any.
   */
  submit(submission: Submission): SubmitResult {
    const evaluation = this.evaluate(submission);
    this.commit(evaluation);
    return evaluation.result;
  }

  /**
   * Decides a submission without changing the authority, so a host can persist
   * the new entries first and commit only after the write succeeded. Nothing
   * else may be evaluated or committed between this call and its commit.
   *
   * @param submission - Client, base version and ordered changes.
   * @param budget - Ends the batch early once spent; the changes after are left unprocessed for the next submission (R9).
   * @returns The outcome and the entries it would append.
   */
  evaluate(submission: Submission, budget?: EvaluationBudget): Evaluation {
    const base = this.version;
    if (submission.version < this.start || submission.version > base) return { result: { accepted: [], version: base, stale: true }, entries: [], base, apply: () => undefined };
    const since = this.since(submission.version);
    const unchanged = (result: SubmitResult): Evaluation => ({ result, entries: [], base, apply: () => undefined });
    // A client submits only after catching up to its previous submission, so its own entries never follow the base.
    // Otherwise the changes are in a frame the authority cannot rebuild; nothing is processed.
    if (since.some((entry) => entry.client === submission.client)) return unchanged({ accepted: [], version: base, stale: true });
    const last = this.lastSeq.get(submission.client) ?? -1;
    if (submission.changes.some((change) => change.seq <= last)) return unchanged({ accepted: [], version: base, stale: true });
    // Others' changes since the base, rebased step by step into each incoming change's frame.
    let others = since.flatMap(entryDeltas);
    const accepted: number[] = [];
    const renamed = this.pendingRenames(submission);
    // Everything the batch decides stays local until `apply`, which the commit runs.
    const entries: LogEntry[] = [];
    const additions: (readonly string[])[] = [];
    const facts: EntryFacts[] = [];
    let current = this.current, state = this.state;
    const finish = (rejected?: { seq: number; reason: string }): Evaluation => {
      const result: SubmitResult = rejected === undefined ? { accepted, version: base + entries.length } : { accepted, rejected, version: base + entries.length };
      return { result, entries, base, ...(this.records ? { facts } : {}), apply: () => {
        entries.forEach((entry, index) => {
          this.log.push(entry);
          this.lastSeq.set(submission.client, entry.seq);
          if (additions[index]!.length === 0) return;
          const list = this.renames.get(submission.client) ?? [];
          for (const identity of additions[index]!) list.push({ identity, seenAt: base + index + 1 });
          this.renames.set(submission.client, list);
        });
        this.current = current;
        this.state = state;
      } };
    };
    for (const change of submission.changes) {
      // A checked document attribute that someone else wrote since this change's base is a stale write (proposal 5.6).
      const stale = checkedRootConflict(this.rules.schema, change.delta, others, this.undeclaredRoots);
      if (stale !== null) return finish({ seq: change.seq, reason: `${STALE_OBJECT}:${stale}` });
      // An undo that would take content others inserted meanwhile is refused whole (proposal 7).
      const rebased = rebaseChange(change.delta, others, change.undo === true);
      const delta = rebased.delta;
      others = rebased.others;
      if (rebased.swallowed) return finish({ seq: change.seq, reason: UNDO_CONFLICT });
      const outcome = evaluateCandidate(this.rules, current, state, delta, { rebased: others.length > 0, renamed, actor: submission.actor });
      if (typeof outcome === "string") return finish({ seq: change.seq, reason: outcome });
      entries.push(outcome.repair === undefined ? { client: submission.client, seq: change.seq, delta } : { client: submission.client, seq: change.seq, delta, repair: outcome.repair });
      additions.push(outcome.renamed);
      if (this.records) facts.push(entryFacts(this.rules.schema, current, delta));
      accepted.push(change.seq);
      current = outcome.doc;
      state = outcome.state;
      // The correction belongs to this entry; the batch's later changes are rebased over it too.
      if (outcome.repair !== undefined) others.push(outcome.repair);
      for (const identity of outcome.renamed) renamed.add(identity);
      // At least one change is always decided, so a backlog advances whatever each change costs.
      if (accepted.length < submission.changes.length && budget?.spent() === true) break;
    }
    return finish();
  }

  /**
   * Accepts an evaluation's entries.
   *
   * @param evaluation - Result of `evaluate` on the current version.
   */
  commit(evaluation: Evaluation): void {
    if (evaluation.base !== this.version) throw new Error("Evaluation is stale");
    evaluation.apply();
  }

  /**
   * Returns the identities renamed for a client that its submission was made
   * without seeing, and forgets the ones it has seen.
   *
   * @param submission - Submission.
   * @returns Identities the submission may still use under their old names.
   */
  private pendingRenames(submission: Submission): Set<string> {
    const list = (this.renames.get(submission.client) ?? []).filter((entry) => entry.seenAt > submission.version);
    if (list.length === 0) this.renames.delete(submission.client); else this.renames.set(submission.client, list);
    return new Set(list.map((entry) => entry.identity));
  }
}
