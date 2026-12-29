import { drawingStrokeDashPresets, formatDrawingPaintColor as createPaintColor, resolveDrawingDash, type DrawingAppearance } from "@quirekit/drawing-geometry";
import type { QuireWidgetBoxStyle } from "@quirekit/renderer";

/**
 * Projects canonical Word drawing appearance into renderer-neutral box paint.
 *
 * @param appearance - Validated fill and outline appearance.
 * @returns Box paint shared by Canvas and SVG widget compilation.
 */
export function createWordDrawingBoxStyle(
  appearance: DrawingAppearance
): QuireWidgetBoxStyle {
  if (appearance.stroke.kind === "none") {
    return {
      fill: createPaintColor(
        appearance.fill.color,
        appearance.fill.opacity
      ),
      stroke: { color: "transparent", width: 0 }
    };
  }

  const lineDash = resolveDrawingDash(drawingStrokeDashPresets[appearance.stroke.dash], Math.max(1, appearance.stroke.width));
  return {
    fill: createPaintColor(appearance.fill.color, appearance.fill.opacity),
    stroke: {
      color: createPaintColor(
        appearance.stroke.color,
        appearance.stroke.opacity
      ),
      width: appearance.stroke.width,
      ...(lineDash === undefined ? {} : { lineDash })
    }
  };
}
