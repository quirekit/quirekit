import { whiteboardRecord } from "@quirekit/whiteboard";
import { restoreCamera } from "../model/viewport";
import type { Board } from "../session";
import type { WhiteboardBookmark } from "./types";

/** @param value - Optional untrusted local metadata. @returns A bounded camera or no override to the normal opening view. */
export function readBookmark(value: unknown): WhiteboardBookmark | undefined {
  if (!whiteboardRecord(value) || !whiteboardRecord(value.point)) return;
  const { pageId, k, fitted, width, height } = value;
  const { x, y } = value.point;
  if (typeof pageId !== "string" || !pageId || pageId.length > 256 || typeof fitted !== "boolean" ||
    typeof k !== "number" || !Number.isFinite(k) || k < .01 || k > 12 ||
    typeof x !== "number" || typeof y !== "number" || !(Math.abs(x) <= 1e9 && Math.abs(y) <= 1e9) ||
    typeof width !== "number" || typeof height !== "number" || !(width > 0 && width <= 1e6 && height > 0 && height <= 1e6)) return;
  return { pageId, point: { x, y }, k, fitted, width, height };
}

/** @param board - Live page. @returns Current scene center and the size used for fitting. */
export function captureView(board: Board): WhiteboardBookmark {
  const { x, y } = board.midpoint;
  return { pageId: board.book.current.id, point: board.at, k: board.camera.k,
    fitted: !!board.camera.fitted, width: x * 2, height: y * 2 };
}

/** @param board - Live workspace. @param value - Stored local camera, separate from the drawing. */
export function restoreView(board: Board, value: WhiteboardBookmark): void {
  if (board.dragging || board.editing || board.lifetime.signal.aborted) return;
  const view = readBookmark(value);
  if (!view) return;
  const index = board.book.state.pages.findIndex(page => page.id === view.pageId);
  if (index < 0) return;
  if (index !== board.book.state.active) board.transition(() => board.book.go(index), true);
  const midpoint = board.midpoint;
  if (view.fitted && (view.width !== midpoint.x * 2 || view.height !== midpoint.y * 2)) return board.fit();
  board.camera = { ...restoreCamera(view, midpoint), fitted: view.fitted };
  board.state();
}
