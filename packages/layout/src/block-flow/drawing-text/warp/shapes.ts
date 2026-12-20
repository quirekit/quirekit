import { resolveDrawingWarpShape } from "@quirekit/drawing-geometry";
import type { QuireTextWarpShape } from "./types";

/**
 * @param preset - Text body preset.
 * @param adjustments - Original, unscaled DrawingML values.
 * @returns The shared shape descriptor, or undefined for ordinary text.
 */
export function resolveQuireTextWarpShape(preset: string, adjustments?: Readonly<Record<string, number>>): QuireTextWarpShape | undefined {
  return resolveDrawingWarpShape(adjustments ? { preset, adjustments } : { preset });
}
