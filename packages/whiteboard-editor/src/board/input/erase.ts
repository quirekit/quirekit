import { cutStroke } from "./eraser/cut";
import { pigmentProbe } from "./eraser/coverage";
import { sweep } from "./eraser/shape";
import { eraseObjects } from "./eraser/objects";
import { extentOf } from "../model/geometry";
import { inkPath } from "../model/mask";
import type { Box, Point } from "../model/types";
import type { Board } from "../session";
import type { Drag } from "./types";

/** @param board - Stable page. @param drag - Accumulated erase operation. @param point - New scene position. */
export function eraseAlong(board: Board, drag: Drag, point: Point): void {
  if (board.pen.partial) {
    const last = drag.points.at(-1)!;
    if (last.x !== point.x || last.y !== point.y) drag.points.push(point);
    // No document mutations until release. One scheduled repaint serves all coalesced samples.
    board.pixelErase = drag.points;
    board.draw();
    return;
  }
  const size = drag.removed.size;
  const radius = board.pen.eraserSize / (2 * board.camera.k);
  // Consume coalesced turns in order, retaining only the last point between frames.
  drag.points.push(point);
  eraseObjects(board.scene.elements, drag.points, radius, board.camera.k, drag.removed);
  drag.points = [point];
  if (size === drag.removed.size) return;
  board.erasing = drag.removed;
  board.draw();
}

/** @param board - Canvas with an active eraser. @param viewport - Visible scene.
 * @returns Inverse clipping path for eligible ink, including the interiors of loops drawn by the eraser.
 */
export function erasePreview(board: Board, viewport: Box): Path2D | undefined {
  if (!board.pixelErase) return;
  const rings = sweep(board.pixelErase, board.pen.eraserSize / (2 * board.camera.k));
  const clip = new Path2D(inkPath(rings));
  clip.rect(viewport.x, viewport.y, viewport.width, viewport.height);
  return clip;
}

/** @param board - Finish one pixel erasure against the untouched source in painter order. */
export function commitErase(board: Board): void {
  const points = board.pixelErase;
  board.pixelErase = undefined;
  if (!points || board.readOnly) return;
  try {
    const eraser = sweep(points, board.pen.eraserSize / (2 * board.camera.k));
    const bounds = extentOf(eraser);
    const probe = pigmentProbe(board.owner, board.registry.addInkRenderers);
    let changed = false;
    const elements = board.scene.elements.flatMap(item => {
      const parts = cutStroke(item, eraser, bounds, probe, board.registry.addInkRenderers);
      if (!parts) return item;
      changed = true;
      return parts;
    });
    if (changed) board.commit({ ...board.scene, elements }, []);
  } catch {
    board.warn(board.t("无法擦除，原笔迹已保留", "Could not erase. Ink kept."));
  }
}
