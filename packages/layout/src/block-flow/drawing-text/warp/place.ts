import { placeDrawingWarpGlyphs } from "@quirekit/drawing-geometry";
import type { QuireRect } from "@quirekit/renderer";
import type { QuirePlacedWarpGlyph, QuireTextWarpShape, QuireWarpGlyph } from "./types";

/**
 * Classic anchors the tops of its glyphs inside the Story frame on single tracks.
 * @param glyphs - Clusters in visual order.
 * @param area - Story bounds after the host's natural text-width adjustment.
 * @param shape - Shared transform in local coordinates.
 * @returns Baseline-centered transforms for Canvas and SVG alike.
 */
export function placeQuireWarpGlyphs(glyphs: readonly QuireWarpGlyph[], area: QuireRect,
  shape: QuireTextWarpShape): readonly QuirePlacedWarpGlyph[] {
  return placeDrawingWarpGlyphs(glyphs, area, shape, 0.8);
}
