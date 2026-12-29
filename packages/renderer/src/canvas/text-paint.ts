import type { QuireTextPaintCommand } from "../core/display-list";
import { segmentGraphemes } from "../widget/text-layout/segments";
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
    if (target.fontKerning !== undefined) layer.fontKerning = target.fontKerning;
    if (target.direction !== undefined) layer.direction = target.direction;
    paint(layer);
  })) paint(target);
}

/** Tracking too small to see that still makes browsers drop ligatures, which text without kerning must not form. */
const ligatureBreakingSpacing = 0.001;

/**
 * Sets the tracking and kerning native text is painted with.
 *
 * @param target - Canvas target receiving the state.
 * @param command - Text-like command.
 */
export function setCanvasTextSpacing(target: Canvas2DRenderTarget, command: QuireTextPaintCommand): void {
  target.letterSpacing = `${command.letterSpacing || (command.kerning === false ? ligatureBreakingSpacing : 0)}px`;
  if (target.fontKerning !== undefined) {
    target.fontKerning = command.kerning === undefined ? "auto" : command.kerning ? "normal" : "none";
  }
}

/**
 * Splits text for a target that cannot turn kerning off, so each grapheme stands
 * at the sum of the advances before it, where layout put it.
 *
 * @param target - Canvas target with the command's font set.
 * @param command - Text-like command.
 * @returns Text pieces with their offsets from the command's origin.
 */
export function splitCanvasText(target: Canvas2DRenderTarget, command: QuireTextPaintCommand): readonly { readonly text: string; readonly x: number }[] {
  if (command.kerning !== false || target.fontKerning !== undefined || target.measureText === undefined || command.direction === "rtl") {
    return [{ text: command.text, x: 0 }];
  }
  let x = 0;
  return segmentGraphemes(command.text).map(({ text }) => {
    const piece = { text, x };
    // The measured width of one grapheme already carries the target's tracking.
    x += target.measureText!(text).width;
    return piece;
  });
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
