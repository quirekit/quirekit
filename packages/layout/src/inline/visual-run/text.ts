import type { QuireShapedVisualRun } from "@quirekit/renderer";
import type { QuireInlineTextRun } from "../types";

/**
 * Builds the painted text for a visual run in logical order.
 *
 * Collapsed whitespace has zero advance and is dropped, so the painted string
 * matches the collapsed layout while the caret stops still cover every position.
 *
 * @param visualRun - Visual run whose clusters carry the source offsets.
 * @param run - Source run owning the text.
 * @returns Painted text in logical order.
 */
export function buildVisualRunText(
  visualRun: QuireShapedVisualRun,
  run: QuireInlineTextRun
): string {
  if (run.replacement !== undefined) {
    return "";
  }
  const clusters = areVisualRunClustersInLogicalOrder(visualRun.clusters)
    ? visualRun.clusters
    : [...visualRun.clusters].sort((first, second) => first.from - second.from);
  let text = "";

  for (const cluster of clusters) {
    const clusterText = run.text.slice(cluster.from, cluster.to);
    // Drop only collapsed whitespace (zero advance); keep every other glyph.
    if (cluster.advance === 0 && isWhitespaceText(clusterText)) {
      continue;
    }
    text += clusterText;
  }

  return text;
}

/**
 * Checks whether clusters are already in source/logical order.
 *
 * LTR native text, the long-paragraph hot path, arrives in this order. Avoiding
 * per-line array copies and sorts keeps fragment building proportional to the
 * actual cluster count instead of allocation-heavy utility chains.
 *
 * @param clusters - Visual-run clusters to inspect.
 * @returns Whether the clusters are monotonically ordered by source offset.
 */
function areVisualRunClustersInLogicalOrder(
  clusters: QuireShapedVisualRun["clusters"]
): boolean {
  let previous = -Infinity;

  for (const cluster of clusters) {
    if (cluster.from < previous) {
      return false;
    }
    previous = cluster.from;
  }

  return true;
}

/**
 * Checks whether text consists only of whitespace.
 *
 * @param text - Text slice to inspect.
 * @returns Whether the text is non-empty whitespace.
 */
function isWhitespaceText(text: string): boolean {
  return /^\s+$/u.test(text);
}
