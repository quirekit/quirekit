import type { DrawingFrame, DrawingFrameMatrix, DrawingFramePoint, DrawingFrameRect } from "./types";

/** @param angle - Clockwise degrees in a sheet with y increasing downward. @returns Stable rotation coefficients. */
export function drawingRotationAxes(angle: number): { cosine: number; sine: number } {
  const radians = angle * Math.PI / 180;
  /** @param value - Rotation coefficient. @returns Exact 0 or ±1 at the orthogonal angles. */
  function snap(value: number): number {
    for (const exact of [0, 1, -1]) if (Math.abs(value - exact) < 1e-12) return exact;
    return value;
  }
  return { cosine: snap(Math.cos(radians)), sine: snap(Math.sin(radians)) };
}

/** @param frame - Unrotated frame and clockwise angle. @param inverse - Map sheet points back into the frame.
 * @returns The rotation around the frame center in sheet coordinates. */
export function drawingFrameRotation(frame: DrawingFrame, inverse = false): DrawingFrameMatrix {
  const { x, y, width, height } = frame.rect;
  const { cosine, sine } = drawingRotationAxes(inverse ? -frame.rotation : frame.rotation);
  const cx = x + width / 2, cy = y + height / 2;
  return { a: cosine, b: sine, c: -sine, d: cosine,
    e: (1 - cosine) * cx + sine * cy, f: (1 - cosine) * cy - sine * cx };
}

/** @param matrix - Forward or inverse drawing rotation. @param point - Input point. @returns Projected point in the same sheet. */
export function transformDrawingPoint({ a, b, c, d, e, f }: DrawingFrameMatrix, { x, y }: DrawingFramePoint): DrawingFramePoint {
  return { x: a * x + c * y + e, y: b * x + d * y + f };
}

/** @param frame - Unrotated rectangle and angle. @param outset - Optional outline width beyond each local edge.
 * @returns Smallest axis-aligned rectangle enclosing the rotated frame and its outline. */
export function rotatedDrawingBounds(frame: DrawingFrame, outset = 0): DrawingFrameRect {
  const rect = frame.rect;
  if (!frame.rotation && !outset) return rect;
  const { cosine, sine } = drawingRotationAxes(frame.rotation);
  const across = Math.abs(cosine), down = Math.abs(sine);
  const width = across * (rect.width + 2 * outset) + down * (rect.height + 2 * outset);
  const height = down * (rect.width + 2 * outset) + across * (rect.height + 2 * outset);
  return { x: rect.x + (rect.width - width) / 2, y: rect.y + (rect.height - height) / 2, width, height };
}

/** @param frame - Drawn frame and its clockwise rotation. @param local - Ink bounds relative to the frame.
 * @returns A sheet-space bound rotating the local rectangle about the object's actual center. */
export function projectDrawingInkBounds(frame: DrawingFrame, local: DrawingFrameRect): DrawingFrameRect {
  const x = frame.rect.x + local.x, y = frame.rect.y + local.y, { width, height } = local;
  const matrix = drawingFrameRotation(frame);
  const corners = [
    { x, y }, { x: x + width, y }, { x, y: y + height }, { x: x + width, y: y + height }
  ].map(point => transformDrawingPoint(matrix, point));
  const xs = corners.map(point => point.x), ys = corners.map(point => point.y);
  const left = Math.min(...xs), top = Math.min(...ys);
  return { x: left, y: top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
}
