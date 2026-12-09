import type { QuireTextPaintCommand } from "../core/display-list";
import { createCanvasGradient, paintCanvasShadowed } from "./path-paint";
import type { Canvas2DRenderTarget } from "./types";

/**
 * Paints a text run, casting its shadow once for the fill and outline together.
 * The shadow layer inherits the target's text state so glyphs land where they
 * would on the target; without layer support the run is painted unshadowed.
 *
 * @param target - Canvas target in the command's coordinate space.
 * @param command - Text-like command, possibly carrying a shadow.
 * @param paint - Paints the run onto a target.
 */
export function paintCanvasTextEffects(target: Canvas2DRenderTarget, command: QuireTextPaintCommand,
  paint: (receiver: Canvas2DRenderTarget) => void): void {
  const shadow = command.shadow;
  // Glyph ink may overhang the line box, so the layer keeps half a line of margin.
  const margin = (command.lineWidth ?? 0) + command.rect.height / 2;
  const rect = { x: command.rect.x - margin, y: command.rect.y - margin,
    width: command.rect.width + margin * 2, height: command.rect.height + margin * 2 };
  if (shadow === undefined || !paintCanvasShadowed(target, rect, shadow, layer => {
    layer.font = target.font;
    if (target.letterSpacing !== undefined) layer.letterSpacing = target.letterSpacing;
    if (target.direction !== undefined) layer.direction = target.direction;
    paint(layer);
  })) paint(target);
}

/**
 * Resolves the paint for a text fill or stroke: a stroke matching the fill
 * color shares the fill gradient, as synthetic bold strokes do.
 *
 * @param target - Canvas target creating gradients.
 * @param command - Text-like command.
 * @param color - Fill or stroke color token.
 * @returns Gradient or color paint.
 */
export function resolveCanvasTextPaint(target: Canvas2DRenderTarget, command: QuireTextPaintCommand,
  color: string): CanvasRenderingContext2D["fillStyle"] {
  return color === command.fillStyle ? createCanvasGradient(target, command.fillGradient) ?? color : color;
}
