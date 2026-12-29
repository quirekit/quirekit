import type { QuireGradientPaint, QuirePathCommand, QuirePathSegment, QuireShadowPaint } from "../core/display-list";
import type { QuireRect } from "../core/geometry";
import { splitQuireCompoundStroke } from "../core/portable-paint";
import { createCanvasFacetedPattern } from "./faceted-gradient";
import { fillCanvasPathPattern } from "./fill-pattern";
import type { Canvas2DRenderTarget } from "./types";

/** Largest offscreen layer, in device pixels, used for shadows. */
const maxLayerArea = 16_777_216;

/** Offscreen copy of a target region sharing the target's coordinate space. */
interface CanvasPathLayer {
  /** Layer context drawing in the target's coordinate space. */
  readonly context: Canvas2DRenderTarget;
  /**
   * Copies the layer back onto a target in device pixels.
   *
   * @param target - Target receiving the layer.
   */
  place(target: Canvas2DRenderTarget): void;
}

/**
 * Paints a path command. A shadow goes through an offscreen layer so the whole shape casts a
 * single one; without layer support it is left out.
 *
 * @param target - Canvas target in the command's coordinate space.
 * @param command - Path command to paint.
 */
export function paintCanvasPathCommand(target: Canvas2DRenderTarget, command: QuirePathCommand): void {
  if (command.shadow === undefined || !paintCanvasShadowed(target, command.rect, command.shadow, layer => paintCanvasPathLayers(layer, command))) {
    paintCanvasPathLayers(target, command);
  }
}

/**
 * Paints content on an offscreen layer, then places the layer with a shadow so
 * overlapping passes cast one shadow.
 *
 * @param target - Canvas target receiving the shadowed content.
 * @param rect - Region the content and its shadow cover, in target coordinates.
 * @param shadow - Shadow paint.
 * @param paint - Paints the content onto the layer.
 * @returns Whether a layer was available; when false nothing was painted.
 */
export function paintCanvasShadowed(target: Canvas2DRenderTarget, rect: QuireRect, shadow: QuireShadowPaint,
  paint: (layer: Canvas2DRenderTarget) => void): boolean {
  const layer = createCanvasPathLayer(target, rect);
  if (layer === undefined) return false;
  paint(layer.context);
  const scale = readTransformScale(target);
  target.save?.();
  target.shadowColor = shadow.color;
  target.shadowBlur = shadow.blur * scale;
  target.shadowOffsetX = shadow.offsetX * scale;
  target.shadowOffsetY = shadow.offsetY * scale;
  layer.place(target);
  target.restore?.();
  return true;
}

/**
 * Fills the path, then strokes each of its lines.
 *
 * @param target - Canvas target receiving the shape.
 * @param command - Path command to paint.
 */
function paintCanvasPathLayers(target: Canvas2DRenderTarget, command: QuirePathCommand): void {
  tracePath(target, command.segments);
  if (command.fillStyle !== undefined) {
    if (command.fillPattern === undefined || !fillCanvasPathPattern(target, command.fillPattern, command.fillRule)) {
      target.fillStyle = createCanvasGradient(target, command.fillGradient) ?? command.fillStyle;
      if (command.fillRule) target.fill?.(command.fillRule);
      else target.fill?.();
    }
  }
  if (command.strokeStyle === undefined) return;
  for (const line of splitQuireCompoundStroke(command)) if (line.strokeStyle !== undefined) {
    if (line !== command) tracePath(target, line.segments);
    strokePath(target, line);
  }
}

/**
 * Strokes one line.
 *
 * @param target - Canvas target whose current path is the command path.
 * @param command - Path command supplying stroke state.
 */
function strokePath(target: Canvas2DRenderTarget, command: QuirePathCommand): void {
  target.strokeStyle = command.strokeStyle!;
  target.lineWidth = command.lineWidth ?? 1;
  target.setLineDash?.(command.lineDash ?? []);
  target.lineCap = command.lineCap ?? "butt";
  target.lineJoin = command.lineJoin ?? "miter";
  target.miterLimit = command.miterLimit ?? 10;
  target.stroke?.();
}

/**
 * @param target - Canvas target with gradient support.
 * @param gradient - Gradient paint, if any.
 * @returns Canvas gradient or pattern, or undefined when absent or unsupported.
 */
export function createCanvasGradient(target: Canvas2DRenderTarget, gradient: QuireGradientPaint | undefined): CanvasGradient | CanvasPattern | undefined {
  if (gradient === undefined) return undefined;
  if (gradient.kind === "faceted") return createCanvasFacetedPattern(target, gradient);
  const paint = gradient.kind === "linear"
    ? target.createLinearGradient?.(gradient.from.x, gradient.from.y, gradient.to.x, gradient.to.y)
    : target.createRadialGradient?.(gradient.center.x, gradient.center.y, 0, gradient.center.x, gradient.center.y, Math.max(gradient.radius, 0.001));
  if (paint === undefined) return undefined;
  for (const stop of gradient.stops) paint.addColorStop(Math.min(1, Math.max(0, stop.offset)), stop.color);
  return paint;
}

/**
 * Creates a device-aligned offscreen layer covering a rectangle.
 *
 * @param target - Target whose transform the layer copies.
 * @param rect - Region in target coordinates.
 * @returns Layer, or undefined when offscreen canvases or transforms are unavailable.
 */
function createCanvasPathLayer(target: Canvas2DRenderTarget, rect: QuireRect): CanvasPathLayer | undefined {
  const matrix = target.getTransform?.();
  if (matrix === undefined || typeof OffscreenCanvas !== "function" || !target.drawImage || !target.setTransform) return undefined;
  const corners = [[rect.x, rect.y], [rect.x + rect.width, rect.y], [rect.x, rect.y + rect.height], [rect.x + rect.width, rect.y + rect.height]]
    .map(([x, y]) => [matrix.a * x! + matrix.c * y! + matrix.e, matrix.b * x! + matrix.d * y! + matrix.f] as const);
  const left = Math.floor(Math.min(...corners.map(point => point[0]))), top = Math.floor(Math.min(...corners.map(point => point[1])));
  const width = Math.ceil(Math.max(...corners.map(point => point[0]))) - left, height = Math.ceil(Math.max(...corners.map(point => point[1]))) - top;
  if (!(width > 0 && height > 0) || width * height > maxLayerArea) return undefined;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d") as unknown as Canvas2DRenderTarget | null;
  if (context === null) return undefined;
  context.setTransform?.(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e - left, matrix.f - top);
  return {
    context,
    place(receiver): void {
      receiver.save?.();
      receiver.setTransform?.(1, 0, 0, 1, 0, 0);
      receiver.drawImage?.(canvas, left, top, width, height);
      receiver.restore?.();
    }
  };
}

/** @param target - Canvas target. @returns Device pixels per coordinate unit. */
function readTransformScale(target: Canvas2DRenderTarget): number {
  const matrix = target.getTransform?.();
  return matrix === undefined ? 1 : Math.hypot(matrix.a, matrix.b) || 1;
}

/**
 * Builds a fresh current path from display segments.
 *
 * @param target - Canvas target receiving the path.
 * @param segments - Ordered path segments.
 */
function tracePath(target: Canvas2DRenderTarget, segments: readonly QuirePathSegment[]): void {
  target.beginPath?.();
  for (const segment of segments) {
    switch (segment.kind) {
      case "move-to": target.moveTo?.(segment.point.x, segment.point.y); break;
      case "line-to": target.lineTo?.(segment.point.x, segment.point.y); break;
      case "quadratic-curve-to": target.quadraticCurveTo?.(segment.control.x, segment.control.y, segment.point.x, segment.point.y); break;
      case "bezier-curve-to":
        target.bezierCurveTo?.(segment.control1.x, segment.control1.y, segment.control2.x, segment.control2.y, segment.point.x, segment.point.y);
        break;
      case "close-path": target.closePath?.(); break;
    }
  }
}
