import { resolveDrawingWarpShape } from "@quirekit/drawing-geometry";
import type { QuireTextWarpShape } from "./types";

/**
 * Word stretches its square warp over the text area like any other envelope,
 * so the neutral `textPlain` bends text here although it has straight edges.
 * @param preset - Text body preset.
 * @param adjustments - Original, unscaled DrawingML values.
 * @returns The shared shape descriptor, or undefined for ordinary text.
 */
export function resolveQuireTextWarpShape(preset: string, adjustments?: Readonly<Record<string, number>>): QuireTextWarpShape | undefined {
  const source = adjustments ? { preset, adjustments } : { preset };
  return resolveDrawingWarpShape(source)
    ?? (preset === "textPlain" ? { kind: "envelope", source, top: () => 0, bottom: () => 1 } : undefined);
}
