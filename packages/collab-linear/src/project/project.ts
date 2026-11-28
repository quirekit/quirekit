import { Slice, type Node } from "@quirekit/pm-model";
import { ReplaceStep, TransformError } from "@quirekit/pm-transform";
import type { EditorState, Transaction } from "@quirekit/pm-state";
import { applyToDocument } from "../delta/window";
import type { Delta } from "../types";
import { projectAttributes } from "./attributes";

/** Result of turning a delta into an editor transaction. */
export interface Projection {
  /** Transaction to dispatch. */
  readonly transaction: Transaction;
  /** Document the delta produces. */
  readonly target: Node;
  /** False when local steps could not reproduce the target and the whole content was replaced. */
  readonly exact: boolean;
}

/**
 * Turns a delta into ordinary local steps. Token index equals document
 * position, so each op maps to a position directly; content edits replace
 * only their own range (with a slice of the target document, which carries
 * the right open depths and node attributes), and attribute runs become
 * attribute and mark steps. History and decorations therefore map through
 * the change as if it had been typed locally.
 *
 * @param state - Editor state the delta applies to.
 * @param delta - Delta.
 * @returns Projection; throws when the delta breaks the schema.
 */
export function projectDelta(state: EditorState, delta: Delta): Projection {
  return projectDeltas(state, [delta]);
}

/**
 * Projects several consecutive deltas into one transaction, each still as
 * local steps, so the editor dispatches once for a whole batch.
 *
 * @param state - Editor state the first delta applies to.
 * @param deltas - Deltas, each relative to the result of the previous one.
 * @returns Projection of the whole batch; throws when a delta breaks the schema.
 */
export function projectDeltas(state: EditorState, deltas: readonly Delta[]): Projection {
  const transaction = state.tr;
  let target = state.doc;
  let exact = true;
  for (const delta of deltas) {
    target = applyToDocument(state.schema, target, delta);
    if (!exact) continue;
    // A step can fail on an intermediate structure the target never has; the whole replacement below covers it.
    try { exact = appendSteps(transaction, delta, target); } catch (error) { if (!(error instanceof TransformError)) throw error; exact = false; }
  }
  if (exact && transaction.doc.eq(target)) return { transaction, target, exact: true };
  const fallback = state.tr.replaceWith(0, state.doc.content.size, target.content);
  for (const [key, value] of Object.entries(target.attrs)) fallback.setDocAttribute(key, value);
  return { transaction: fallback, target, exact: false };
}

/**
 * Appends the steps of one delta to a transaction whose document is the delta's base.
 *
 * @param transaction - Transaction.
 * @param delta - Delta.
 * @param target - Document the delta produces.
 * @returns Whether the transaction now produces exactly `target`.
 */
function appendSteps(transaction: Transaction, delta: Delta, target: Node): boolean {
  let pos = 0;
  for (let index = 0; index < delta.ops.length; index++) {
    const op = delta.ops[index]!;
    if ("retain" in op) {
      if (op.patch === undefined) { pos += op.retain; continue; }
      // Patched runs up to the next insert or delete project together, so marks spanning them take one step.
      let end = pos + op.retain;
      let last = end;
      while (index + 1 < delta.ops.length && "retain" in delta.ops[index + 1]!) {
        const next = delta.ops[++index] as { retain: number; patch?: unknown };
        end += next.retain;
        if (next.patch !== undefined) last = end;
      }
      // After the delta's last op the rest is an implicit retain, so the document matches the target to its end.
      const safeEnd = index + 1 === delta.ops.length ? transaction.doc.content.size : end;
      projectAttributes(transaction, target, pos, last, safeEnd);
      pos = end;
      continue;
    }
    // Content edits replace their range with the target's own slice, which fits exactly when the edit is
    // balanced; an edit that opens nodes a later op closes is extended over the following ops until it does.
    const replaced = replaceExactly(transaction, delta, index, pos, target);
    if (replaced !== null) { index = replaced.last; pos = replaced.pos; continue; }
    // The edit only balances outside its own ops: replace whole siblings around everything left.
    if (replaceSiblings(transaction, delta, index, pos, target)) break;
    if ("insert" in op) transaction.replace(pos, pos, target.slice(pos, pos + op.insert.length));
    else transaction.replace(pos, pos + op.delete, Slice.empty);
    pos += "insert" in op ? op.insert.length : 0;
  }
  for (const [key, value] of Object.entries(target.attrs)) {
    const current = transaction.doc.attrs[key];
    if (current !== value && JSON.stringify(current) !== JSON.stringify(value)) transaction.setDocAttribute(key, value);
  }
  settleAttributes(transaction, target);
  return transaction.doc.eq(target);
}

/**
 * Brings attributes to the target where only they still differ. A replace
 * keeps the attributes of the nodes it joins at an open slice boundary, so an
 * edit that also changed such a node leaves the right structure with stale
 * attributes on it.
 *
 * @param transaction - Transaction.
 * @param target - Target document.
 */
function settleAttributes(transaction: Transaction, target: Node): void {
  const content = transaction.doc.content;
  if (content.size !== target.content.size) return;
  const start = content.findDiffStart(target.content);
  const end = content.findDiffEnd(target.content);
  if (start === null || end === null) return;
  projectAttributes(transaction, target, start, Math.max(end.a, start + 1), content.size);
}

/** How far an exact replacement reached. */
interface Replaced {
  /** Index of the last op the replacement covers. */
  readonly last: number;
  /** Position after the replacement, in the target. */
  readonly pos: number;
}

/** Ops an unbalanced edit may be extended over before giving up on an exact replacement. */
const REACH = 64;

/**
 * Replaces the range of the content op at `index`, extended over following
 * ops as needed, with the target's slice of the same range.
 *
 * @param transaction - Transaction whose document matches the target before `pos`.
 * @param delta - Delta.
 * @param index - Index of an insert or delete op.
 * @param pos - Position of the op.
 * @param target - Document the delta produces.
 * @returns Covered ops and the position after them, or null when no exact replacement fits.
 */
function replaceExactly(transaction: Transaction, delta: Delta, index: number, pos: number, target: Node): Replaced | null {
  let removed = 0;
  let added = 0;
  for (let last = index; last < delta.ops.length && last < index + REACH; last++) {
    const op = delta.ops[last]!;
    if ("retain" in op) { removed += op.retain; added += op.retain; continue; }
    if ("insert" in op) added += op.insert.length; else removed += op.delete;
    const next = delta.ops[last + 1];
    // An insert and the delete right after it are one replacement.
    if (next !== undefined && "delete" in next && "insert" in op) continue;
    if (transaction.maybeStep(new ReplaceStep(pos, pos + removed, target.slice(pos, pos + added))).failed === null) return { last, pos: pos + added };
  }
  return null;
}

/**
 * Replaces the smallest run of whole sibling nodes that covers every op from
 * `index` on with the target's nodes. Positions inside the run map to its
 * edges, so this is only the fallback for edits that balance nowhere closer.
 *
 * @param transaction - Transaction whose document matches the target before `pos`.
 * @param delta - Delta.
 * @param index - Index of the first op not yet applied.
 * @param pos - Position of that op.
 * @param target - Document the delta produces.
 * @returns Whether the replacement fitted.
 */
function replaceSiblings(transaction: Transaction, delta: Delta, index: number, pos: number, target: Node): boolean {
  const doc = transaction.doc;
  let end = pos;
  let changedEnd = pos;
  for (const op of delta.ops.slice(index)) {
    if ("insert" in op) continue;
    end += "retain" in op ? op.retain : op.delete;
    if (!("retain" in op) || op.patch !== undefined) changedEnd = end;
  }
  const shift = target.content.size - doc.content.size;
  const $lo = doc.resolve(pos);
  const $hi = doc.resolve(Math.min(changedEnd, doc.content.size));
  for (let depth = $lo.sharedDepth($hi.pos); depth >= 0; depth--) {
    const from = $lo.posAtIndex($lo.index(depth), depth);
    const at = $hi.index(depth);
    const start = $hi.posAtIndex(at, depth);
    const to = at < $hi.node(depth).childCount && $hi.pos > start ? start + $hi.node(depth).child(at).nodeSize : start;
    if (to + shift < from || target.resolve(from).depth !== depth || target.resolve(to + shift).depth !== depth) continue;
    if (transaction.maybeStep(new ReplaceStep(from, to, target.slice(from, to + shift))).failed === null) return true;
  }
  return false;
}
