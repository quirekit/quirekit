import { parseQuireFontPixelSize } from "../../shaping/font-size";
import type { QuireTextMetrics } from "../../text";
import type { QuireInlineTextRun } from "../types";

/**
 * Grows a run's vertical extents by its absolute baseline offset: a raised run reaches higher above the baseline, a
 * lowered one deeper below it, so the line box makes room for it. Fixed line boxes ignore extents, so they keep their
 * height.
 *
 * @param run - Source run.
 * @param metrics - Measured run metrics.
 * @returns Metrics including the offset.
 */
export function extendInlineRunMetricsForLineExtentShift(run: QuireInlineTextRun, metrics: QuireTextMetrics): QuireTextMetrics {
  const shift = run.lineExtentShift;
  if (shift === undefined || shift === 0) return metrics;
  const fontSize = parseQuireFontPixelSize(run.font) ?? 16;
  const ascent = metrics.ascent ?? fontSize * 0.8;
  const descent = metrics.descent ?? fontSize * 0.2;
  return {
    ...metrics,
    ascent: ascent + Math.max(0, shift),
    descent: descent + Math.max(0, -shift),
    ...(metrics.lineHeight === undefined ? {} : { lineHeight: metrics.lineHeight + Math.abs(shift) })
  };
}
