import { collectQuireMetricSamplesByFont } from "../../text/metric-samples";
import { parseQuireFontPixelSize } from "../../shaping/font-size";
import type { QuireTextMeasurer, QuireTextMetrics } from "../../text";
import type { QuireFontLineExtentsResolver, QuireInlineTextRun } from "../types";

/**
 * Measures the natural font box for the scripts that a run actually paints.
 * @param run - Source run before line wrapping.
 * @param measureText - Layout-scoped memoized font measurer.
 * @param fontLineExtents - Optional document rule replacing the measured face box.
 * @returns Natural extents and font leading, without paragraph spacing.
 */
export function measureInlineNaturalLineMetrics(
  run: QuireInlineTextRun,
  measureText: QuireTextMeasurer["measureText"],
  fontLineExtents?: QuireFontLineExtentsResolver
): QuireTextMetrics {
  const samples = collectQuireMetricSamplesByFont([run], run.font, "Hg");
  const fontSize = parseQuireFontPixelSize(run.font) ?? 16;
  let ascent = 0;
  let descent = 0;
  let lineHeight = 0;
  for (const sample of samples.get(run.font) ?? []) {
    const measured = measureText(sample, run.font);
    const face = { ascent: measured.ascent ?? fontSize * 0.8, descent: measured.descent ?? (fontSize - fontSize * 0.8) };
    // A replacement is the whole single line, so it also supersedes normal line height.
    const replaced = fontLineExtents?.(run.font, face) ?? null;
    ascent = Math.max(ascent, replaced?.ascent ?? face.ascent);
    descent = Math.max(descent, replaced?.descent ?? face.descent);
    lineHeight = Math.max(lineHeight, replaced === null ? measured.lineHeight ?? 0 : replaced.ascent + replaced.descent);
  }
  return { width: 0, ascent, descent, lineHeight: Math.max(lineHeight, ascent + descent) };
}
