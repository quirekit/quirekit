import { transform } from "../delta/transform";
import type { Delta } from "../types";
import type { LogEntry } from "./types";

/**
 * Rebases one incoming change over the others' changes since its base, and
 * those over it, so the next change of the batch sees them in its frame.
 *
 * @param delta - Incoming change in the client's frame.
 * @param others - Others' changes since the base, in the incoming change's frame.
 * @param undo - Whether the change is an undo, which must not take others' content.
 * @returns The rebased change, the others in the frame after it, and whether an undo swallowed others' content.
 */
export function rebaseChange(delta: Delta, others: readonly Delta[], undo: boolean): { readonly delta: Delta; readonly others: Delta[]; readonly swallowed: boolean } {
  const report = undo ? { swallowed: false } : undefined;
  let current = delta;
  const next = others.map((other) => {
    const rebased = transform(other, current, true, report);
    const moved = transform(current, other, false);
    current = rebased;
    return moved;
  });
  return { delta: current, others: next, swallowed: report?.swallowed === true };
}

/**
 * Lists the changes of one entry in order: the client's change, then the
 * authority's corrections.
 *
 * @param entry - Log entry.
 * @returns Deltas, each relative to the result of the previous one.
 */
export function entryDeltas(entry: LogEntry): Delta[] {
  return entry.repair === undefined ? [entry.delta] : [entry.delta, entry.repair];
}
