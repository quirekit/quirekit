import { knownDeviationOf } from "./known-deviations";
import type { ConformanceIssue, ConformanceReport } from "./types";

/**
 * Lists issues a producer introduced that are not tracked deviations.
 *
 * An issue counts as inherited when the input it was derived from already had
 * the same rule, context and part; preserving someone else's deviation is not
 * ours to fix.
 *
 * @param report - Conformance report of the produced package.
 * @param input - Report of the package it was derived from, when there is one.
 * @returns Issues that should fail the producer's tests.
 */
export function unexpectedConformanceIssues(
  report: ConformanceReport,
  input?: ConformanceReport
): ConformanceIssue[] {
  const inherited = new Set((input?.issues ?? []).map(issueKey));
  return report.issues.filter(issue => !inherited.has(issueKey(issue)) && !knownDeviationOf(issue));
}

/**
 * Formats issues as one line each for test failure messages.
 *
 * @param issues - Issues to describe.
 * @returns Lines of `rule context @ part path: message`.
 */
export function describeConformanceIssues(issues: readonly ConformanceIssue[]): string {
  return issues
    .map(issue => `${issue.rule} ${issue.context} @ ${issue.part} ${issue.path}: ${issue.message}`)
    .join("\n");
}

/**
 * Identifies an issue independently of its occurrence.
 *
 * @param issue - Conformance issue.
 * @returns Rule, context and part joined.
 */
function issueKey(issue: ConformanceIssue): string {
  return `${issue.rule}\u0000${issue.context}\u0000${issue.part}`;
}
