import { area, center } from "../model/geometry";
import { selectionViewport, workspace, restoreCamera } from "../model/viewport";
import { captureView, restoreView } from "../pages/bookmark";
import type { Item } from "../model/types";
import type { Board } from "../session";

/**
 * @param board - View that owns local CSS coordinates and the active page.
 * @param pane - Actual extension panel, including its heading and footer.
 * @param signal - Disposed before the panel is detached.
 * @param current - Whether the same original objects still belong to this comparison.
 * @returns A scoped camera control for individual passages when the host permits navigation.
 */
export function compareSource(board: Board, pane: HTMLElement, signal: AbortSignal, current: () => boolean): ((items?: Item[]) => void) | undefined {
  if (board.fixedViewport || !current()) return;
  const previous = captureView(board);
  board.root.dataset.comparing = "";
  const selected = board.selected.size > 0;
  const original = area(selected ? board.selection : board.scene.elements);
  let box = original;
  let owned = board.camera;
  let last = board.midpoint;
  const observer = new ResizeObserver(update);
  observer.observe(pane);
  observer.observe(board.root);
  signal.addEventListener("abort", () => {
    observer.disconnect();
    delete board.root.dataset.comparing;
    board.comparison = undefined;
    if (board.camera === owned && board.book.current.id === previous.pageId) restoreView(board, previous);
    else if (!board.lifetime.signal.aborted) board.render();
  }, { once: true });

  // A new explicit request can take over after a manual pan. Clearing the
  // citation alone must never undo a later pan.
  return (items) => {
    if (signal.aborted || (!items && !board.comparison)) return;
    box = items ? area(items) : original;
    board.comparison = items ? {scene:board.scene,box} : undefined;
    if (!items && board.camera !== owned) return board.render();
    owned = board.camera;
    observer.observe(pane);
    observer.observe(board.root);
    update();
  };

  /** Recompute only on panel or viewport size changes. A user's pan or zoom owns the camera from then on. */
  function update(): void {
    const mid = board.midpoint;
    const resized = mid.x !== last.x || mid.y !== last.y;
    last = mid;
    if (!current() || board.dragging || board.editing || (!resized && board.camera !== owned)) {
      observer.disconnect();
      return;
    }
    const view = selected && !board.comparison ? selectionViewport(mid) : workspace(mid, false);
    const root = board.root.getBoundingClientRect(), panel = pane.getBoundingClientRect();
    if (!root.width || !root.height || !panel.width || !panel.height) return;
    // Convert browser rectangles to the same local space used by pointer input and fitCamera.
    const left = (panel.left - root.left) * mid.x * 2 / root.width;
    const top = (panel.top - root.top) * mid.y * 2 / root.height;
    if (left > view.x + 64) view.width = Math.min(view.width, left - view.x - 22);
    else view.height = Math.min(view.height, top - view.y - 22);
    if (view.width < 40 || view.height < 40) return;
    const k = Math.max(0.01, Math.min(1.5, view.width / (box.width || 1), view.height / (box.height || 1)));
    owned = restoreCamera({ point: center(box), k }, center(view));
    board.camera = owned;
    board.state();
  }
}
