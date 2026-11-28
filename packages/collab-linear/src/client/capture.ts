import type { Transaction } from "@quirekit/pm-state";
import { isEmptyDelta } from "../delta/builder";
import { compose } from "../delta/compose";
import { diffDocuments } from "../diff/docs";
import { createApplicability } from "../tokens/attrs";
import type { ActivityHint } from "../records/types";
import type { ClientCore } from "./core";
import { hintsOf } from "./hints";
import { MERGE_WINDOW_MS, mergesWith } from "./pending/merge";

/**
 * Records editor changes made since the last capture as one change, merging
 * it into the unsent tail when both are consecutive typing (R18).
 *
 * @param core - Client state.
 * @param transaction - The transaction that produced the change, when known; its step maps place ambiguous edits.
 */
export function captureChange(core: ClientCore, transaction?: Transaction): void {
  if (core.applying || core.stopped || core.resetting || core.host.readOnly === true) return;
  const state = core.host.getState();
  if (state.doc === core.shadow) return;
  const started = core.host.measure === undefined ? 0 : performance.now();
  // Step ranges cost steps times ranges; very large transactions are diffed as one window instead.
  const hints = transaction !== undefined && transaction.steps.length <= 4096 && transaction.before === core.shadow && transaction.doc === state.doc
    ? hintsOf(transaction) : undefined;
  const delta = diffDocuments(state.schema, core.shadow, state.doc, hints);
  core.shadow = state.doc;
  if (isEmptyDelta(delta)) { core.host.measure?.("capture", performance.now() - started); return; }
  if (core.unsettled) core.capturedUnsettled = true;
  const now = core.host.now?.() ?? Date.now();
  const undo = transaction !== undefined && core.host.isUndo?.(transaction) === true;
  const activity = transaction === undefined ? undefined : core.host.activity?.(transaction);
  const tail = core.pending.unsentTail();
  // An undo, or a change the editor names as more than typing, keeps its own change, so the server judges and records it alone.
  const plain = (hint: ActivityHint | undefined) => hint === undefined || (hint.kind === undefined && (hint.input === undefined || hint.input === "typing"));
  if (!undo && plain(activity) && tail !== undefined && tail.change.undo !== true && plain(tail.change.activity) && now - tail.at <= MERGE_WINDOW_MS && mergesWith(tail.change.delta, delta, state.doc)) {
    core.pending.mergeTail(compose(tail.change.delta, delta, createApplicability(state.schema)), now);
  } else core.pending.add(delta, now, undo, activity);
  core.host.measure?.("capture", performance.now() - started);
}
