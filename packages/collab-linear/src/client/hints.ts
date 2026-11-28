import type { Step } from "@quirekit/pm-transform";
import type { Transaction } from "@quirekit/pm-state";
import type { DiffHints } from "../types";

/** A range one step edited, in the document before the step and after it. */
type StepRange = [from: number, to: number];

/**
 * Collects where a transaction's steps edited the document, in the
 * coordinates of the document before and after the transaction. Each list
 * is built in one pass over the steps, carrying earlier ranges through each
 * step's map, so the cost follows steps times ranges rather than slicing the
 * mapping once per step.
 *
 * @param transaction - Transaction.
 * @returns Change starts and paired ranges.
 */
export function hintsOf(transaction: Transaction): DiffHints {
  const steps = transaction.steps;
  const own = steps.map((step, index) => stepRange(step, transaction.docs[index]!.content.size));
  if (own.some((range) => range === null)) return { before: [], after: [] };
  const known = own as StepRange[];
  // After-coordinates: carry each step's result range forward through the later steps.
  const after: StepRange[] = [];
  steps.forEach((step, index) => {
    const map = step.getMap();
    for (const range of after) { range[0] = map.map(range[0], -1); range[1] = map.map(range[1], 1); }
    after.push([map.map(known[index]![0], -1), map.map(known[index]![1], 1)]);
  });
  // Before-coordinates: carry each step's own range back through the earlier steps.
  const before: StepRange[] = Array.from({ length: steps.length });
  const carried: { index: number; range: StepRange }[] = [];
  for (let index = steps.length - 1; index >= 0; index--) {
    const inverse = steps[index]!.getMap().invert();
    for (const entry of carried) { entry.range[0] = inverse.map(entry.range[0], -1); entry.range[1] = inverse.map(entry.range[1], 1); }
    carried.push({ index, range: [known[index]![0], known[index]![1]] });
  }
  for (const entry of carried) before[entry.index] = entry.range;
  return { before: before.map((range) => range[0]), after: after.map((range) => range[0]), ranges: mergePairs(before, after) };
}

/**
 * Returns the range a step edits in the document it applies to.
 *
 * @param step - Step.
 * @param size - Content size of that document.
 * @returns Range, `[0, 0]` for a step that only changes document attributes, or null for an unknown step.
 */
function stepRange(step: Step, size: number): StepRange | null {
  const fields = step as unknown as { from?: number; to?: number; pos?: number };
  if (typeof fields.from === "number" && typeof fields.to === "number") return [fields.from, Math.min(fields.to, size)];
  if (typeof fields.pos === "number") return [fields.pos, Math.min(fields.pos + 1, size)];
  return (step.toJSON() as { stepType?: string }).stepType === "docAttr" ? [0, 0] : null;
}

/**
 * Merges paired ranges that overlap or touch in either document, keeping
 * pairs in order in both.
 *
 * @param before - Ranges in the document before, one per step.
 * @param after - Ranges in the document after, one per step.
 * @returns Merged pairs, or undefined when the order differs between the documents.
 */
function mergePairs(before: readonly StepRange[], after: readonly StepRange[]): DiffHints["ranges"] {
  const pairs = before.map((range, index) => ({ before: [...range] as StepRange, after: [...after[index]!] as StepRange }))
    .filter((pair) => pair.before[1] > pair.before[0] || pair.after[1] > pair.after[0])
    .sort((x, y) => x.before[0] - y.before[0] || x.after[0] - y.after[0]);
  const merged: typeof pairs = [];
  for (const pair of pairs) {
    const last = merged[merged.length - 1];
    if (last !== undefined && (pair.before[0] <= last.before[1] || pair.after[0] <= last.after[1])) {
      last.before[1] = Math.max(last.before[1], pair.before[1]);
      last.after = [Math.min(last.after[0], pair.after[0]), Math.max(last.after[1], pair.after[1])];
      continue;
    }
    merged.push(pair);
  }
  for (let index = 1; index < merged.length; index++) if (merged[index]!.after[0] < merged[index - 1]!.after[1]) return undefined;
  return { before: merged.map((pair) => pair.before), after: merged.map((pair) => pair.after) };
}
