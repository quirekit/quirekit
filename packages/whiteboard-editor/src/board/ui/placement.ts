import type { Box } from "../model/types";
import type { Board } from "../session";

/**
 * @param board - Camera and observed action bar dimensions.
 * @param bounds - Selection projected to canvas CSS coordinates.
 * @param width - Workspace width.
 * @param height - Workspace height.
 */
export function positionActions(board: Board, bounds: Box, width: number, height: number): void {
  const { x, y } = bounds;
  const right = x + bounds.width, bottom = y + bounds.height;
  const outside = right < 0 || bottom < 0 || x > width || y > height;
  board.root.toggleAttribute("data-offscreen", outside);
  if (outside || board.dragging || width <= 680 || height <= 520) return;
  const half = board.actionSize.width / 2, h = board.actionSize.height || 40;
  // Follow the visible portion of a large object. Reserve the rotation grip
  // above it and flip below before falling back to a free edge of the viewport.
  const mid = (Math.max(0, x) + Math.min(width, right)) / 2;
  const left = Math.min(width - half - 8, Math.max(80 + half, mid));
  const above = y - h - 40, below = bottom + 16;
  const min = left - half < board.headerSpace.left || left + half > width - board.headerSpace.right ? 72 : 8;
  const max = height - h - 76;
  const top = above >= min ? Math.min(above, max) : below <= max ? Math.max(below, min) : min;
  board.root.style.setProperty("--actions-x", left + "px");
  board.root.style.setProperty("--actions-y", top + "px");
}
