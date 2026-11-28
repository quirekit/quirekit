import type { ConformanceIssue } from "./types";

/** A deviation QuireKit output is known to have, tracked by the conformance report. */
export interface KnownDeviation {
  /** Entry ID in `docs/changes/ofd-semantic-editing/standard-conformance.zh-CN.md`. */
  readonly id: string;
  /** One-line Chinese summary. */
  readonly summary: string;
  /** Issue patterns that belong to this deviation. */
  readonly matches: readonly { readonly rule: string; readonly context: RegExp }[];
}

/**
 * Deviations current writer and preservation output still has.
 *
 * IDs are stable and shared with the conformance report. Tests accept issues
 * matching these entries, fail on any other issue, and fail when an entry is no
 * longer observed. Whoever fixes a deviation removes its entry in the same
 * commit; new entries are added only by the conformance review, which also
 * re-checks each removal and records it in the report.
 */
export const knownDeviations: readonly KnownDeviation[] = [];

/**
 * Finds the known deviation an issue belongs to.
 *
 * @param issue - Conformance issue.
 * @returns The matching entry, or undefined for an unexpected issue.
 */
export function knownDeviationOf(issue: ConformanceIssue): KnownDeviation | undefined {
  return knownDeviations.find(deviation =>
    deviation.matches.some(match => match.rule === issue.rule && match.context.test(issue.context))
  );
}
