import type { MarkerTab, MarkerTabStop } from "./types";

/** Rounding allowance of a marker that ends on a stop, in twips. */
const tolerance = 0.01;

/**
 * Finds where the text after a marker's tab starts.
 *
 * @param end - End of the marker, in twips from the paragraph's origin like every other length here.
 * @param stops - Stops of the style, the level and the paragraph in that order; the last one at a position counts.
 * @param interval - Default tab interval of the document, above zero.
 * @returns Next stop at or beyond the marker, or the next multiple of the interval.
 */
export function resolveMarkerTab(end: number, stops: readonly MarkerTabStop[], interval: number): MarkerTab {
  const alignments = new Map(stops.map(stop => [stop.position, stop.alignment]));
  let nearest = Infinity;
  for (const [position, alignment] of alignments) {
    if (position >= end - tolerance && alignment !== "clear" && alignment !== "bar") nearest = Math.min(nearest, position);
  }
  if (nearest !== Infinity) return { position: nearest, source: "stop" };
  let next = (Math.floor(end / interval) + 1) * interval;
  while (alignments.get(next) === "clear") next += interval;
  return { position: next, source: "default-grid" };
}
