import type { QuireTextFragment } from "@quirekit/layout/text";
import { resolveQuireExplicitMarkerAscent, resolveQuireFirstLineMetrics, resolveQuireMarkerVisualRuns } from "@quirekit/layout/inline";
import type { CreateWordNumberingMarkerFragmentOptions, WordNumberingMarkerFragmentPlan } from "../types";
import { quireNeutralDocumentProfile } from "../../../../../document-profile/defaults";
import { resolveQuireTextblockMarkerX } from "./geometry";
import { resolveQuireNumberingSuffixAdvance } from "./suffix";

/**
 * Creates one generated marker fragment outside the editable source range.
 *
 * @param options - Marker semantics, paragraph geometry, and text metrics.
 * @returns Marker fragment with no caret stops.
 */
export function createWordNumberingMarkerFragment(
  options: CreateWordNumberingMarkerFragmentOptions
): WordNumberingMarkerFragmentPlan {
  const model = options.paragraphModel ?? quireNeutralDocumentProfile.paragraphModel;
  const { explicitFontSize, baselineShift, fontRuns, ...typography } = model.markerTypography(
    options.marker, options.font, options.documentFontTheme, { ...options.inheritance, baseDirection: options.baseDirection });
  const image = model.markerImage?.(options.marker, typography.font);
  // Font runs paint in bidirectional visual order; plain left-to-right text in one font stays one fragment.
  const visualRuns = options.marker.kind === "task" || image !== undefined ? [] : resolveQuireMarkerVisualRuns(fontRuns ?? [typography], options.baseDirection);
  const runs = visualRuns.length > 1 || visualRuns[0]?.direction === "rtl" ? visualRuns : undefined;
  const runWidths = (runs ?? [typography]).map((run) => options.textMeasurer.measureText(run.text, run.font).width);
  const markerWidth = options.marker.kind === "task"
    ? Math.max(12, Math.min(16, options.lineHeight * 0.62))
    : image?.width ?? runWidths.reduce((sum, width) => sum + width, 0);
  const spaceWidth = options.textMeasurer.measureText(" ", typography.font).width;
  const markerX = resolveQuireTextblockMarkerX({
    geometry: options.geometry,
    firstLine: model.resolveIndentation(options.marker.indentation, options.characterPitch).firstLine,
    baseDirection: options.baseDirection,
    markerWidth,
    gap: options.marker.suffix === "nothing" ? 0 : spaceWidth,
    justification: options.marker.justification
  });
  // Measure and align first, then resolve tabs in logical paragraph coordinates.
  // The resulting advance is consumed by both first-line layout and hit geometry.
  const suffix = resolveQuireNumberingSuffixAdvance(
    options.marker, markerX, markerWidth, options.paragraphWidth,
    options.baseDirection === "rtl", options.characterPitch, spaceWidth, model, options.collisionPolicy
  );
  const textAscent = resolveQuireExplicitMarkerAscent(explicitFontSize, options.font, typography.font, options.baseline, options.textMeasurer);
  // A picture taller than the text grows the first line like an inline image.
  const firstLineAscent = image === undefined || image.height <= (textAscent ?? options.baseline) ? textAscent : image.height;
  const markerLineMetrics = resolveQuireFirstLineMetrics(options.lineHeight, options.baseline, firstLineAscent);
  const fragment: QuireTextFragment = {
    ...typography,
    id: `${options.id}:word-marker`,
    text: options.marker.kind === "task" || image !== undefined ? "" : typography.text,
    range: { from: options.contentStart, to: options.contentStart },
    rect: { x: markerX, y: 0, width: markerWidth, height: markerLineMetrics.height },
    lineHeight: markerLineMetrics.height,
    baseline: markerLineMetrics.ascent,
    caretStops: []
  };
  let runX = markerX;
  const segments = runs?.map((run, index) => {
    const rect = { ...fragment.rect, x: runX, width: runWidths[index]! };
    runX += rect.width;
    const { direction, ...paint } = run;
    return { ...fragment, ...paint, ...(direction === "rtl" ? { direction } : {}), id: index === 0 ? fragment.id : `${fragment.id}-${index}`, rect };
  });
  return {
    fragment,
    ...(segments === undefined ? {} : { segments }),
    suffix,
    ...(baselineShift === undefined || baselineShift === 0 ? {} : { baselineShift }),
    ...(firstLineAscent === undefined ? {} : { firstLineAscent })
  };
}
