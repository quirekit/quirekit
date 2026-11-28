import type { QuirePoint } from "@quirekit/renderer";
import { moveDrawingFrame, resizeDrawingFrame, rotateDrawingFrame } from "@quirekit/drawing-geometry";
import type {
  QuireDrawingControllerOptions,
  QuireDrawingFrame,
  QuireDrawingResizeHandle,
  QuireDrawingTransientTrack
} from "../types";

const defaultMinimumExtent = { width: 12, height: 12 } as const;

/**
 * Measures one CSS-client pointer displacement.
 *
 * @param start - Gesture start point.
 * @param current - Current pointer point.
 * @returns Euclidean displacement.
 */
export function measureQuireDrawingPointerDistance(
  start: QuirePoint,
  current: QuirePoint
): number {
  return Math.hypot(current.x - start.x, current.y - start.y);
}

/**
 * Creates the latest transient track for one manipulation family.
 *
 * @param kind - Manipulation family.
 * @param startFrame - Accepted frame when the gesture began.
 * @param startPoint - Projected gesture origin.
 * @param currentPoint - Latest projected pointer point.
 * @param handle - Optional resize handle.
 * @param lockAspectRatio - Whether resize preserves aspect ratio.
 * @param options - Gesture geometry policy.
 * @returns Immutable transient preview track.
 */
export function createQuireDrawingManipulationTrack(
  kind: "move" | "resize" | "rotate",
  startFrame: QuireDrawingFrame,
  startPoint: QuirePoint,
  currentPoint: QuirePoint,
  handle: QuireDrawingResizeHandle | undefined,
  lockAspectRatio: boolean,
  options: QuireDrawingControllerOptions
): QuireDrawingTransientTrack {
  const previewFrame = kind === "move"
    ? moveDrawingFrame(startFrame, startPoint, currentPoint)
    : kind === "resize" && handle !== undefined
      ? resizeDrawingFrame(
          startFrame,
          startPoint,
          currentPoint,
          handle,
          lockAspectRatio,
          options.minimumExtent ?? defaultMinimumExtent,
          options
        )
      : rotateDrawingFrame(startFrame, startPoint, currentPoint);
  return {
    kind,
    startFrame,
    previewFrame,
    startPoint,
    currentPoint
  };
}
