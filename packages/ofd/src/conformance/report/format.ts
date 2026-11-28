import { knownDeviationOf } from "../known-deviations";
import type { ConformanceIssue, ConformanceReport } from "../types";

/** Output options for a human-readable report. */
export interface ConformanceFormatOptions {
  /** Report title, usually the checked file. */
  readonly title: string;
  /** Maximum locations listed under each issue group. */
  readonly locations: number;
}

/** Issues sharing one rule and context. */
interface IssueGroup {
  /** Representative issue. */
  readonly first: ConformanceIssue;
  /** Every issue of the group. */
  readonly issues: ConformanceIssue[];
}

/**
 * Formats a conformance report as Markdown, grouping repeated deviations.
 *
 * @param report - Report to format.
 * @param options - Title and location limit.
 * @returns Markdown text.
 */
export function formatConformanceReport(
  report: ConformanceReport,
  options: ConformanceFormatOptions
): string {
  const checked = report.parts.filter(part => part.schema !== undefined).length;
  const skipped = report.parts.filter(part => part.skipped !== undefined);
  const groups = groupIssues(report.issues);
  const lines = [
    `# OFD 符合性报告：${options.title}`,
    "",
    `依据 GB/T 33190-2016 附录 A Schema 与正文条款。按 Schema 校验 ${checked} 个部件，` +
      `未判定 ${skipped.length} 个（${summarizeSkipped(skipped.map(part => part.skipped!))}）。`,
    "",
    report.issues.length === 0
      ? "未发现偏离。"
      : `发现 ${report.issues.length} 处偏离，归为 ${groups.length} 类。`,
    ""
  ];

  for (const group of groups) {
    const known = knownDeviationOf(group.first);
    lines.push(
      `## ${known ? `[${known.id}] ` : ""}${group.first.rule} · ${group.first.context} × ${group.issues.length}`,
      ""
    );
    lines.push(`- 依据：${group.first.basis}`, `- 说明：${group.first.message}`);

    for (const issue of group.issues.slice(0, options.locations)) {
      lines.push(
        `- ${issue.part} \`${issue.path}\`${issue.objectId ? `（ID ${issue.objectId}）` : ""}`
      );
    }
    if (group.issues.length > options.locations) {
      lines.push(`- ……另有 ${group.issues.length - options.locations} 处`);
    }

    lines.push("");
  }
  return lines.join("\n");
}

/**
 * Groups issues by rule and context, largest group first.
 *
 * @param issues - Issues in discovery order.
 * @returns Groups ordered by size, then by first appearance.
 */
export function groupIssues(issues: readonly ConformanceIssue[]): IssueGroup[] {
  const groups = new Map<string, IssueGroup>();
  for (const issue of issues) {
    const key = `${issue.rule}\u0000${issue.context}`;
    const group = groups.get(key) ?? { first: issue, issues: [] };
    group.issues.push(issue);
    groups.set(key, group);
  }
  return [...groups.values()].sort((left, right) => right.issues.length - left.issues.length);
}

/**
 * Counts skipped parts by reason.
 *
 * @param reasons - Skip reason of each part.
 * @returns Short Chinese summary.
 */
function summarizeSkipped(reasons: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const reason of reasons) {
    counts.set(reason, (counts.get(reason) ?? 0) + 1);
  }
  return [...counts].map(([reason, count]) => `${reason} ${count} 个`).join("；") || "无";
}
