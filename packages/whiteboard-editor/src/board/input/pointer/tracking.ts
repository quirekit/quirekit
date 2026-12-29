import type { Board } from "../../session";
import type { Point } from "../../model/types";

/**
 * Capture belongs to the window for the life of a contact. A browser may transfer
 * element capture to an overlay before dispatching the final pointer event.
 * @param board - Owning surface.
 * @param move - One local pointer sample.
 * @param up - Complete the original gesture exactly once.
 * @param cancel - Discard an explicitly cancelled contact.
 * @returns Start and stop tracking, shared by both fingers of a pinch.
 */
export function trackContacts(
  board: Board,
  move: (e: PointerEvent) => void,
  up: (e: PointerEvent) => void,
  cancel: (e: PointerEvent) => void
) {
  let active: AbortController | undefined;
  /** Remove all listeners, including on unmount during a gesture. */
  function stop(): void {
    active?.abort();
    active = undefined;
  }
  board.lifetime.signal.addEventListener("abort", stop, { once: true });
  return {
    stop,
    /** Start only when the canvas owns a pointer. Keep hover events local. */
    start() {
      if (active) return;
      active = new AbortController();
      const options = { signal: active.signal, capture: true };
      board.win.addEventListener("pointermove", move, options);
      board.win.addEventListener("pointerup", up, options);
      board.win.addEventListener("pointercancel", cancel, options);
      board.win.addEventListener("blur", () => board.cancel(), { signal: active.signal });
    }
  };
}

/**
 * @param start - Press position in scene coordinates.
 * @param last - Last real move.
 * @param end - Position sent with pointerup.
 * @param k - Display scale.
 * @returns The release position, defending against a stale down coordinate after a capture transfer.
 */
export function releasePoint(start: Point, last: Point, end: Point, k: number): Point {
  if (end.x === start.x && end.y === start.y && Math.hypot(last.x - start.x, last.y - start.y) * k > 3) return last;
  return end;
}
