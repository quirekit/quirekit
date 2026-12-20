import { drawingTextWarpPresets, resolveDrawingWarpShape, type DrawingTextWarp, type DrawingWarpShape } from "@quirekit/drawing-geometry";
import type { PptxWarpShape } from "./types.ts";

/**
 * @param source - Direct text-body warp with all adjustment handles.
 * @returns Slide adapter retaining the public arc and ring descriptors.
 */
export function slideWarpShape(source: DrawingTextWarp): PptxWarpShape | undefined {
  const shape = resolveDrawingWarpShape(source);
  if (!shape) return undefined;
  if (source.preset === "textRingInside" || source.preset === "textRingOutside") {
    return { kind: "ring", source, inside: source.preset === "textRingInside" };
  }
  if (shape.kind === "envelope") return shape;
  return { ...shape, path: source.preset === "textArchDown" ? "archDown" : source.preset === "textCircle" ? "circle" : "archUp" };
}

/** @param shape - Slide or user-supplied shape. @returns A shared local-coordinate shape. */
export function geometryShape(shape: PptxWarpShape): DrawingWarpShape {
  if (shape.kind === "envelope") return shape;
  if (shape.kind === "ring") return resolveDrawingWarpShape(shape.source ?? { preset: shape.inside ? "textRingInside" : "textRingOutside" })!;
  if (shape.start !== undefined && shape.sweep !== undefined) {
    return { ...shape, start: shape.start, sweep: shape.sweep };
  }
  return resolveDrawingWarpShape({ preset: pathPreset(shape.path) })!;
}

/** @param path - Public slide path family. @returns DrawingML name. */
export function pathPreset(path: "archUp" | "archDown" | "circle"): string {
  return { archUp: "textArchUp", archDown: "textArchDown", circle: "textCircle" }[path];
}

/** Built-in non-plain presets, projected from the shared DrawingML definitions. */
export const warpShapes: Readonly<Record<string, PptxWarpShape>> = Object.freeze(Object.fromEntries(
  drawingTextWarpPresets.filter(preset => preset !== "textPlain").map(preset => [preset, slideWarpShape({ preset })!])
));
