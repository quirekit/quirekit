import type { ShapedRunData } from "../shaping";
import type { QuireTextLayoutOptions, QuireTextLineMetricContribution } from "../types";
import type { LineRun } from "../wrap";
import type { TextLineExtents, TextLineVerticalMetrics } from "./types";
import { resolveTextLineBox } from "../../../text-line-box/resolve";

/**
 * Prepares natural run metrics once, then resolves only participants of each line.
 * @param options - Natural fallback metrics and the paragraph's spacing policy.
 * @param shapedData - Optional shaped font metrics keyed by source run.
 * @returns Per-line baseline and advance resolver.
 */
export function createLineSpacingResolver(
  options: QuireTextLayoutOptions,
  shapedData: ReadonlyMap<number, ShapedRunData>
): (line: LineRun, index: number, count: number) => TextLineVerticalMetrics {
  const fallback = {
    ascent: options.lineSpacing?.fallbackMetrics?.ascent ?? options.baselineOffset,
    descent: options.lineSpacing?.fallbackMetrics?.descent
      ?? Math.max(0, options.lineHeight - options.baselineOffset)
  };
  const metrics = options.runs.map((run, index) => {
    const shaped = shapedData.get(index);
    const ascent = run.ascent ?? shaped?.ascent ?? fallback.ascent;
    const descent = run.descent ?? shaped?.descent ?? fallback.descent;
    const leading = Math.max(0, (run.lineHeight ?? 0) - ascent - descent) / 2;
    return { ascent: ascent + leading, descent: descent + leading };
  });

  /**
   * @param line - Source participants after wrapping.
   * @param index - Current visual line index.
   * @param count - Total visual line count before pagination.
   * @returns Resolved line geometry; glyph ink is deliberately not a minimum advance.
   */
  return (line, index, count) => {
    // Spaces do not size a line that has visible text, objects or a final paragraph mark.
    const final = index === count - 1;
    const sized = line.graphemes.filter(item => item.text.trim() !== "" || options.runs[item.run]?.replacement !== undefined);
    const visible = sized.some(item => options.runs[item.run]?.replacement === undefined);
    const participants = new Set((sized.length > 0 || final ? sized : line.graphemes).map(item => item.run));
    if (participants.size === 0 && (!final || options.finalLineMetricContribution === undefined)) participants.add(line.end.run);
    let text: TextLineExtents = { ascent: 0, descent: 0 };
    let content: TextLineExtents = { ascent: 0, descent: 0 };
    let hasText = false;
    let hasObject = false;
    for (const index of participants) {
      const run = options.runs[index];
      const natural = metrics[index] ?? fallback;
      if (run?.replacement === undefined) {
        text = unionExtents(text, natural);
        hasText = true;
      } else {
        hasObject = true;
      }
      const shift = run?.baselineShift ?? 0;
      content = unionExtents(content, {
        ascent: Math.max(0, natural.ascent + shift),
        descent: Math.max(0, natural.descent - shift)
      });
    }
    // The paragraph mark sizes the final line only when it holds no visible text; beside objects
    // its descent is dropped, so the line ends at the objects' bottom.
    const endMark = final && !visible ? options.finalLineMetricContribution : undefined;
    if (endMark !== undefined) {
      text = unionExtents({ ascent: 0, descent: 0 }, endMark);
      content = hasObject ? { ascent: Math.max(content.ascent, endMark.ascent ?? 0), descent: content.descent }
        : unionExtents(content, endMark);
      hasText = true;
    }
    if (!hasText) text = hasObject ? { ascent: 0, descent: 0 } : fallback;
    content = unionExtents(content, options.lineMetricContributions?.[index]);
    return resolveTextLineBox(content, text, options.lineSpacing!);
  };
}

/**
 * @param current - Accumulated baseline-relative bounds.
 * @param contribution - Optional participant bounds.
 * @returns Union without introducing a paragraph-wide minimum.
 */
function unionExtents(
  current: TextLineExtents,
  contribution: QuireTextLineMetricContribution | undefined
): TextLineExtents {
  return {
    ascent: Math.max(current.ascent, contribution?.ascent ?? 0),
    descent: Math.max(current.descent, contribution?.descent ?? 0)
  };
}
