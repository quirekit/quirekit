import type { QuireRect } from "@quirekit/renderer";
import { createQuireProjectionSourceFlowClip, hasQuireMeasuredSourceFlowClip } from "./clip";
import type { QuireSourceFlowClip, QuireSourceFlowProjection } from "./types";

/**
 * Distance in CSS pixels within which a line top and a page edge are the same edge.
 *
 * A page ends exactly where its next page's first line starts, but the two
 * numbers can be summed in a different order: a retained paragraph is shifted
 * as a whole after an edit, which leaves the last bits different. That error
 * stays below 1e-6 px for flows of a million pixels, so 0.001 absorbs it. It
 * cannot move a line off its own page: such a line would have to start within
 * 0.001 px of the page end, while real lines are far taller than that.
 */
export const quireSourceFlowEdgeTolerance = 0.001;

/** One page's band for assigning lines, paired with its projection. */
export interface QuireOrderedLineClip<Projection extends QuireSourceFlowProjection = QuireSourceFlowProjection> {
  /** Page projection that owns the lines starting in the band. */
  readonly projection: Projection;
  /** Band to compare line tops with. */
  readonly clip: QuireSourceFlowClip;
}

/**
 * Creates the band that decides which lines start on one page.
 *
 * Both edges move up by the same tolerance, so adjacent pages still share one
 * edge and every line top belongs to exactly one page.
 *
 * @param projection - Page projection with a measured source-flow band.
 * @returns Band to compare line tops with; not a painting clip.
 */
export function createQuireProjectionLineClip(projection: QuireSourceFlowProjection): QuireSourceFlowClip {
  const clip = createQuireProjectionSourceFlowClip(projection);
  return { top: clip.top - quireSourceFlowEdgeTolerance, bottom: clip.bottom - quireSourceFlowEdgeTolerance };
}

/**
 * Creates line bands for pages that follow each other without overlap.
 *
 * @param projections - Candidate page projections.
 * @returns Ordered bands, or undefined when each line needs its own page search.
 */
export function createQuireOrderedLineClips<Projection extends QuireSourceFlowProjection>(
  projections: readonly Projection[]
): readonly QuireOrderedLineClip<Projection>[] | undefined {
  const clips: QuireOrderedLineClip<Projection>[] = [];
  let previousBottom = -Infinity;
  for (const projection of projections) {
    if (!hasQuireMeasuredSourceFlowClip(projection)) return undefined;
    const clip = createQuireProjectionLineClip(projection);
    if (!Number.isFinite(clip.top) || !Number.isFinite(clip.bottom)
      || clip.top < previousBottom - quireSourceFlowEdgeTolerance) return undefined;
    clips.push({ projection, clip });
    previousBottom = clip.bottom;
  }
  return clips;
}

/**
 * Checks whether a rectangle lies inside a page's band, up to rounding.
 *
 * @param rect - Rectangle in source-flow coordinates.
 * @param projection - Page projection with a measured source-flow band.
 * @returns Whether the page holds the whole rectangle.
 */
export function doesQuireRectFitProjectionFlow(
  rect: Pick<QuireRect, "y" | "height">,
  projection: QuireSourceFlowProjection
): boolean {
  const clip = createQuireProjectionSourceFlowClip(projection);
  return rect.y >= clip.top - quireSourceFlowEdgeTolerance
    && rect.y + rect.height <= clip.bottom + quireSourceFlowEdgeTolerance;
}
