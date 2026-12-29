import { collectQuireMetricSamplesByFont } from "../../text/metric-samples";
import { parseQuireFontPixelSize } from "../../shaping/font-size";
import type { QuireTextMeasurer } from "../../text";
import type { QuireFontLineExtents, QuireNaturalLineExtentsInput } from "../types";

/**
 * Measures the single line the painted fonts ask for: per font, its box and line gap, or what the document's rule
 * makes of them. Each script a run paints contributes its own face.
 *
 * @param input - Runs, fallback for a line without text, measurer, and document rule.
 * @returns Union of the single-line extents around the shared baseline, without paragraph spacing.
 */
export function measureQuireNaturalLineExtents(input: QuireNaturalLineExtentsInput): QuireFontLineExtents {
  const samplesByFont = collectQuireMetricSamplesByFont(
    input.runs.filter(run => run.hiddenText !== "collapsed"), input.fallbackFont, input.fallbackText ?? "Hg"
  );
  let ascent = 0;
  let descent = 0;
  for (const [font, samples] of samplesByFont) {
    for (const sample of samples) {
      const face = readFace(sample, font, input.textMeasurer);
      // Without a document rule the gap is split around the text, as in a browser's normal line.
      const line = input.fontLineExtents?.(font, face, input.onGrid === true, sample)
        ?? { ascent: face.ascent + face.lineGap / 2, descent: face.descent + face.lineGap / 2 };
      ascent = Math.max(ascent, line.ascent);
      descent = Math.max(descent, line.descent);
    }
  }
  return { ascent, descent };
}

/**
 * Reads a face box, preferring the font file's own values to the whole pixels a browser reports.
 *
 * @param sample - Glyph selecting the face.
 * @param font - CSS font shorthand.
 * @param textMeasurer - Layout-scoped font measurer.
 * @returns Face box with its line gap; a measurer without font boxes yields a box of the font size.
 */
function readFace(sample: string, font: string, textMeasurer: Pick<QuireTextMeasurer, "measureText">): QuireFontLineExtents & { readonly lineGap: number } {
  const measured = textMeasurer.measureText(sample, font);
  const box = measured.face ?? measured;
  const size = parseQuireFontPixelSize(font) ?? 16;
  const ascent = box.ascent ?? size * 0.8;
  const descent = box.descent ?? size - size * 0.8;
  return { ascent, descent, lineGap: Math.max(0, (box.lineHeight ?? 0) - ascent - descent) };
}
