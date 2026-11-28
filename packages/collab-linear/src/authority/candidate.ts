import type { Node, Schema } from "@quirekit/pm-model";
import type { EditorState, Transaction } from "@quirekit/pm-state";
import { applyToDocument } from "../delta/window";
import { diffDocuments } from "../diff/docs";
import { projectDelta } from "../project/project";
import type { Delta } from "../types";
import { TOUCHED_META } from "./plugins";
import { inScope, summarizeChange } from "./scope";
import { LONE_SURROGATE, NON_FINITE, hasNonFiniteNumber, leavesLoneSurrogate } from "./values";
import type { Reconciler, Repairer, Touched, Validator, ValidatorContext } from "./types";

/** What the authority checks a change against. */
export interface CandidateRules {
  /** Document schema. */
  readonly schema: Schema;
  /** Domain checks every accepted document passes. */
  readonly validators: readonly Validator[];
  /** Domain repairs tried when a check fails. */
  readonly repairers: readonly Repairer[];
  /** Corrections of changes rebased over concurrent work. */
  readonly reconcilers: readonly Reconciler[];
  /** Marks transactions run through the plugins as collaboration. */
  readonly mark?: ((transaction: Transaction) => Transaction) | undefined;
}

/** How a change relates to concurrent work. */
export interface Concurrency {
  /** Whether the change was rebased over others' changes. */
  readonly rebased: boolean;
  /** Identities renamed for this client that it has not seen yet. */
  readonly renamed: ReadonlySet<string>;
  /** Actor of the submission, for validators. */
  readonly actor?: string | null | undefined;
}

/** An accepted candidate. */
export interface Accepted {
  /** Authoritative document after the change and any repair. */
  readonly doc: Node;
  /** Editor state with the feature plugins, when the authority keeps one. */
  readonly state: EditorState | undefined;
  /** The authority's own follow-up change, when normalization or a repair changed the result. */
  readonly repair: Delta | undefined;
  /** Identities reconcilers renamed in the change. */
  readonly renamed: readonly string[];
}

/**
 * Evaluates one rebased change. A change rebased over concurrent work is
 * first corrected by the reconcilers. With feature plugins, the change is applied
 * as an ordinary transaction so every feature normalizes the document as it
 * would in an editor, and a plugin that filters the transaction refuses it.
 * Validators then run on the normalized document; when one fails, repairers
 * are tried, again through the plugins.
 *
 * @param rules - Schema, validators and repairers.
 * @param current - Authoritative document.
 * @param state - Plugin state on `current`, if kept.
 * @param delta - Rebased change.
 * @param concurrency - Whether the change was rebased and what was renamed for its client.
 * @returns Accepted result, or the rejection reason.
 */
export function evaluateCandidate(rules: CandidateRules, current: Node, state: EditorState | undefined, delta: Delta,
  concurrency: Concurrency = { rebased: false, renamed: new Set() }): Accepted | string {
  if (hasNonFiniteNumber(delta)) return NON_FINITE;
  let applied: Node;
  try {
    applied = applyToDocument(rules.schema, current, delta);
  } catch (error) {
    return `schema:${error instanceof Error ? error.message : String(error)}`;
  }
  if (leavesLoneSurrogate(applied, delta)) return LONE_SURROGATE;
  const reconciled = concurrency.rebased || concurrency.renamed.size > 0 ? reconcile(rules.reconcilers, current, applied, delta, concurrency.renamed) : { doc: applied, renamed: [] };
  if (typeof reconciled === "string") return reconciled;
  const change = reconciled.doc === applied ? delta : diffDocuments(rules.schema, current, reconciled.doc);
  // Validators and plugins whose scope the change and the plugins' follow-ups leave untouched are skipped.
  const touched = summarizeChange(rules.schema, current, change);
  let next = state === undefined ? undefined : throughPlugins(state, change, touched, rules.mark);
  if (typeof next === "string") return next;
  let doc = next?.doc ?? reconciled.doc;
  if (!doc.eq(reconciled.doc)) {
    const followUp = diffDocuments(rules.schema, reconciled.doc, doc);
    const invalid = schemaError(rules.schema, reconciled.doc, followUp);
    if (invalid !== null) return invalid;
    summarizeChange(rules.schema, reconciled.doc, followUp, touched);
  }
  // The change is diffed only when a validator reads it.
  const context = (candidate: Node): ValidatorContext => {
    let change: Delta | undefined;
    return { actor: concurrency.actor ?? null, get change() { return change ??= candidate === applied ? delta : diffDocuments(rules.schema, current, candidate); } };
  };
  let reason = validate(rules.validators, doc, current, context(doc), touched);
  for (const repair of reason === null ? [] : rules.repairers) {
    const repaired = repair(doc);
    if (repaired === null || validate(rules.validators, repaired, current, context(repaired)) !== null) continue;
    try { repaired.check(); } catch { continue; }
    if (next !== undefined) {
      const fixed = throughPlugins(next, diffDocuments(rules.schema, next.doc, repaired), undefined, rules.mark);
      if (typeof fixed === "string" || validate(rules.validators, fixed.doc, current, context(fixed.doc)) !== null) continue;
      if (!fixed.doc.eq(repaired) && schemaError(rules.schema, repaired, diffDocuments(rules.schema, repaired, fixed.doc)) !== null) continue;
      next = fixed;
    }
    doc = next?.doc ?? repaired;
    reason = null;
    break;
  }
  if (reason !== null) return reason;
  return { doc, state: next, repair: doc.eq(applied) ? undefined : diffDocuments(rules.schema, applied, doc), renamed: reconciled.renamed };
}

/**
 * Checks what plugin follow-ups changed against the schema. Plugin steps such
 * as attribute steps create nodes without validating attribute values, so the
 * follow-up is replayed through the checked window application.
 *
 * @param schema - Document schema.
 * @param base - Document the follow-up applies to.
 * @param followUp - Follow-up change.
 * @returns Reason when the follow-up breaks the schema, or null.
 */
function schemaError(schema: Schema, base: Node, followUp: Delta): string | null {
  try {
    applyToDocument(schema, base, followUp);
    return null;
  } catch (error) {
    return `schema:${error instanceof Error ? error.message : String(error)}`;
  }
}

/**
 * Runs every reconciler on a candidate.
 *
 * @param reconcilers - Reconcilers in order.
 * @param before - Authoritative document.
 * @param candidate - Document after the rebased change.
 * @param delta - Rebased change.
 * @param renamed - Identities renamed for the client that it has not seen yet.
 * @returns Corrected candidate with the identities renamed, or a rejection reason.
 */
function reconcile(reconcilers: readonly Reconciler[], before: Node, candidate: Node, delta: Delta, renamed: ReadonlySet<string>):
  { readonly doc: Node; readonly renamed: readonly string[] } | string {
  const inserted = insertedRanges(delta);
  let doc = candidate;
  const names: string[] = [];
  for (const reconciler of reconcilers) {
    const result = reconciler({ before, candidate: doc, inserted, renamed });
    if (typeof result === "string") return result;
    if (result === null) continue;
    doc = result.doc;
    names.push(...(result.renamed ?? []));
  }
  return { doc, renamed: names };
}

/**
 * Lists the ranges of the resulting document a delta inserted.
 *
 * @param delta - Delta.
 * @returns Ranges `[from, to)` in the resulting document.
 */
function insertedRanges(delta: Delta): (readonly [number, number])[] {
  const ranges: (readonly [number, number])[] = [];
  let pos = 0;
  for (const op of delta.ops) {
    if ("retain" in op) pos += op.retain;
    else if ("insert" in op) { ranges.push([pos, pos + op.insert.length]); pos += op.insert.length; }
  }
  return ranges;
}

/**
 * Applies a change to the plugin state as a transaction, with every plugin's
 * filters and follow-up transactions.
 *
 * @param state - Plugin state.
 * @param delta - Change.
 * @param touched - What the change touched, for plugins limited to a scope.
 * @param mark - Marks the transaction as collaboration for the plugins.
 * @returns New state, or a reason when a plugin refused the transaction.
 */
function throughPlugins(state: EditorState, delta: Delta, touched?: Touched, mark?: (transaction: Transaction) => Transaction): EditorState | string {
  const projected = projectDelta(state, delta).transaction;
  if (touched !== undefined) projected.setMeta(TOUCHED_META, touched);
  const result = state.applyTransaction(mark === undefined ? projected : mark(projected));
  return result.transactions.length === 0 ? "plugin-refused" : result.state;
}

/**
 * Runs every validator.
 *
 * @param validators - Validators.
 * @param doc - Candidate document.
 * @param before - Previous authoritative document.
 * @param context - Actor and change, for author-dependent checks.
 * @param touched - What the change touched; omitted, every validator runs.
 * @returns First rejection reason, or null.
 */
function validate(validators: readonly Validator[], doc: Node, before: Node, context: ValidatorContext, touched?: Touched): string | null {
  for (const check of validators) {
    if (!inScope(check, touched)) continue;
    const reason = check(doc, before, context);
    if (reason !== null) return reason;
  }
  return null;
}
