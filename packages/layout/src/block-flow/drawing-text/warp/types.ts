import type { DrawingTextWarp } from "@quirekit/drawing-geometry";

export type {
  DrawingWarpGlyph as QuireWarpGlyph,
  DrawingWarpPlacement as QuirePlacedWarpGlyph,
  DrawingWarpShape as QuireTextWarpShape
} from "@quirekit/drawing-geometry";

/** A drawing story can explicitly clear optional adjustments. */
export interface QuireTextWarp {
  /** DrawingML text warp name. */
  readonly preset: DrawingTextWarp["preset"];
  /** Explicit adjustment values in DrawingML units. */
  readonly adjustments?: Readonly<Record<string, number>> | undefined;
}
