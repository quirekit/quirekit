import type { QuireRect } from "@quirekit/renderer";
import type { QuireInlineSourceFlowExclusionIntent } from "../source-placement";
import type { QuireInlineExclusionGeometry } from "./exclusion-geometry";

/**
 * Materializes source-relative wrap intent into the coordinate space of the placed rectangle.
 *
 * @param rect - Resolved unexpanded object bounds.
 * @param intent - Non-empty canonical exclusion intent.
 * @returns Generic row-band exclusion geometry.
 */
export function resolveQuireInlineExclusionGeometry(
  rect: QuireRect,
  intent: Exclude<
    QuireInlineSourceFlowExclusionIntent,
    { readonly kind: "none" }
  >
): QuireInlineExclusionGeometry {
  if (intent.kind === "rectangle") {
    return {
      kind: "rectangle",
      bounds: rect,
      clearance: intent.clearance,
      side: intent.side
    };
  }
  if (intent.kind === "block-band") {
    return { kind: "block-band", bounds: rect, clearance: intent.clearance };
  }
  return {
    kind: intent.kind,
    bounds: rect,
    clearance: intent.clearance,
    side: intent.side,
    paths: intent.paths.map((path) => ({
      points: path.points.map((point) => ({
        x: rect.x + point.x * rect.width,
        y: rect.y + point.y * rect.height
      }))
    }))
  };
}
