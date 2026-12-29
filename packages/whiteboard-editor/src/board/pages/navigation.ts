import { expand } from "../model/scene";
import { restoreCamera } from "../model/viewport";
import type { Board } from "../session";

/**
 * @param board - Current workspace.
 * @param action - Synchronous navigation, document change or history command.
 * @param browse - Whether this is a view-only transition allowed in a locked workspace.
 */
export function transitionPage(board: Board, action: () => void, browse: boolean): void {
  if ((board.readOnly && !browse) || board.composing || board.dragging || board.lifetime.signal.aborted) return;
  board.editing?.blur();
  board.closePanel();
  board.cancel();
  // Retain the scene anchor for manual cameras. A fitted page follows the next viewport.
  const before = board.book.state,
    page = board.book.current;
  if (board.camera.fitted) board.book.cameras.delete(page.id);
  else board.book.cameras.set(page.id, { point: board.at, k: board.camera.k });
  try {
    action();
  } catch {
    board.warn(board.t("操作会超出白板容量限制", "This change would exceed the board limit."));
    return;
  }
  if (board.book.state === before) return;
  // Crossing page or history boundaries invalidates permissions cached for the previous visit.
  board.sources.clear();
  // An edit undo keeps the same surviving logical objects editable. Never carry a selection across pages.
  const retained =
    page.id === board.book.current.id && board.selected.size
      ? board.scene.elements.filter(e => !e.isDeleted && board.selected.has(e.id)).map(e => e.id)
      : [];
  board.publishSelection(retained.length ? expand(board.scene.elements, new Set(retained)) : new Set());
  board.preview = undefined;
  if (page.scene.files !== board.scene.files) board.loadImages();
  const camera = board.book.cameras.get(board.book.current.id);
  if (camera) {
    board.camera = restoreCamera(camera, board.midpoint);
    board.state();
  } else board.fit();
  if (!browse) {board.room?.publish(before);board.changed();}
}
