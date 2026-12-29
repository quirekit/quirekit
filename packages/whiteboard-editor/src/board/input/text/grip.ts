import type { Item } from "../../model/types";
import type { Board } from "../../session";
import { editingFrame } from "./frame";
import { textWidth } from "../../model/text/width";
import { canvasPoint } from "../coordinates";
import { releasePoint } from "../pointer/tracking";

/**
 * Move the pending label without taking focus or selecting its text. The input
 * and the handle share one draft; only blur can commit that draft.
 * @param board - Owner of the editing surface.
 * @param label - Detached working copy.
 * @param sync - Refresh the preview after changing its origin.
 * @param bound - A caption uses its parent for movement and width.
 * @returns Disposal for this edit only.
 */
export function textGrip(board: Board, label: Item, sync: (reset?: boolean) => void, bound: boolean): () => void {
  /** @returns Current measured bounds, including new lines typed since focus. */
  function current(): Item {
    return (board.preview ?? board.scene).elements.find(item => item.id === label.id) ?? board.emptyLabel ?? label;
  }
  const grip = editingFrame(board, bound ? undefined : () => {
    if (board.composing || board.dragging || board.readOnly) return;
    Object.assign(label, textWidth(current()));
    sync(true);
  });
  let active: AbortController | undefined;
  /** Release only a gesture started from this grip. */
  function stop(): void {
    if (!active) return;
    active.abort();
    active = undefined;
    board.dragging = false;
    delete board.root.dataset.drag;
  }
  grip.onpointerdown = down => {
    down.preventDefault();
    if (board.dragging || board.composing || down.button !== 0 || board.readOnly) return;
    active = new AbortController();
    const options = { signal: active.signal, capture: true };
    const side = (down.target as HTMLElement).dataset.side;
    const resize = side === "e" || side === "w";
    const origin = { ...label }, measured = current(), angle = Number(measured.angle ?? 0),

      k = board.camera.k;
    const start = canvasPoint(board.canvas, { x: down.clientX, y: down.clientY });
    let last = start;
    board.dragging = true;
    board.root.dataset.drag = resize ? "resize" : "move";
    grip.setPointerCapture(down.pointerId);
    /** @param event - Window sample in CSS pixels. */
    function move(event: PointerEvent): void {
      if (event.pointerId !== down.pointerId) return;
      const pos = canvasPoint(board.canvas, { x: event.clientX, y: event.clientY });
      last = event.type === "pointerup" ? releasePoint(start, last, pos, 1) : pos;
      const dx = (last.x - start.x) / k, dy = (last.y - start.y) / k;
      if (resize) {
        const change = (dx * Math.cos(angle) + dy * Math.sin(angle)) * (side === "w" ? -1 : 1);
        Object.assign(label, Math.abs(change) < 0.5 ? origin : textWidth(measured, measured.width + change, side === "w" ? 1 : 0));
      } else {
        label.x = origin.x + dx;
        label.y = origin.y + dy;
      }
      if (event.type === "pointerup") stop();
      sync();
    }
    /** Abort the move but keep text typed so far. */
    function cancel(): void {
      Object.assign(label, origin);
      stop();
      sync();
    }
    board.win.addEventListener("pointermove", move, options);
    board.win.addEventListener("pointerup", move, options);
    board.win.addEventListener(
      "pointercancel",
      event => {
        if (event.pointerId === down.pointerId) cancel();
      },
      options
    );
    board.win.addEventListener(
      "keydown",
      event => {
        if (event.key === "Escape") {
          event.stopPropagation();
          cancel();
        }
      },
      options
    );
    board.win.addEventListener("blur", cancel, options);
  };
  board.lifetime.signal.addEventListener("abort", stop, { once: true });
  return () => {
    board.lifetime.signal.removeEventListener("abort", stop);
    stop();
    grip.remove();
    if (!bound) board.options.onControls?.("textWidth", []);
  };
}
