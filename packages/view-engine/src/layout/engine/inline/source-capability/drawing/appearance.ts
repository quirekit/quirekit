import { formatDrawingPaintColor as createPaintColor, type DrawingAppearance, type DrawingStroke } from "@quirekit/drawing-geometry";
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

  const lineDash = createStrokeDash(
    appearance.stroke.dash,
    appearance.stroke.width
  );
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

/**
 * Converts one canonical Word dash preset into width-scaled path lengths.
 *
 * @param dash - Canonical outline dash preset.
 * @param width - Accepted outline width in layout units.
 * @returns Alternating dash/gap lengths, or undefined for a solid outline.
 */
function createStrokeDash(
  dash: DrawingStroke["dash"],
  width: number
): readonly number[] | undefined {
  if (dash === "solid") {
    return undefined;
  }
  const unit = Math.max(1, width);
  if (dash === "dash") {
    return [unit * 4, unit * 2];
  }
  if (dash === "dot") {
    return [unit, unit * 2];
  }
  return [unit * 4, unit * 2, unit, unit * 2];
}
