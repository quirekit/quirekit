import type { Board } from "../session";

/**
 * @param board - Mounted page book.
 * @param tile - A visible draggable thumbnail.
 * @param index - Its absolute position in the book, including during search.
 * @param reordered - Restore the current overview and its search after a move.
 */
export function reorderTile(board: Board, tile: HTMLButtonElement, index: number, reordered?: (index: number) => void): void {
  tile.dataset.page = String(index);
  if (board.readOnly || board.book.state.pdf) return;
  const state = board.book.state;
  tile.setAttribute("aria-description", board.t("拖动排序，或按 Alt 加左右键", "Drag to reorder, or use Alt and the arrow keys"));
  /** @param to - Absolute destination. Keep the active page, even when moving another. */
  function move(to: number): void {
    if (board.book.state.pages[index]?.id !== state.pages[index]?.id || board.readOnly) return;
    board.transition(() => board.book.move(index, to));
    if (board.book.state.pages[to]?.id === state.pages[index]?.id) reordered?.(to);
  }
  tile.onkeydown = event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    event.stopPropagation();
    const direction = event.key === "ArrowLeft" ? -1 : 1;
    if (reordered && !event.altKey) {
      const matches = Array.from(tile.parentElement!.querySelectorAll<HTMLElement>("[data-page]:not([hidden])"));
      matches[matches.indexOf(tile) + direction]?.focus();
      return;
    }
    const to = index + direction;
    if (!state.pages[to]) return;
    if (event.altKey) move(to);
    else board.transition(() => board.book.go(to), true);
    if (reordered && event.altKey) return;
    board.root.querySelector<HTMLElement>('.qk-board-reel [data-page="' + to + '"]')?.focus({ preventScroll: true });
  };
  tile.onpointerdown = down => {
    const list = tile.parentElement;
    if (!list || down.button !== 0 || !down.isPrimary || board.dragging || board.composing) return;
    const controller = new AbortController(),
      options = { signal: controller.signal, capture: true };
    let dragging = false,
      destination = index,
      marked: HTMLElement | undefined;
    tile.setPointerCapture(down.pointerId);
    /** @param event - Track one pointer and the insertion edge in client CSS coordinates. */
    function track(event: PointerEvent): void {
      if (event.pointerId !== down.pointerId) return;
      const dx = event.clientX - down.clientX,
        dy = event.clientY - down.clientY;
      if (!dragging && Math.hypot(dx, dy) < 6) return;
      dragging = true;
      tile.dataset.lifted = "";
      const bounds = list!.getBoundingClientRect();
      const inGrid = list!.classList.contains("qk-board-pages-grid");
      const position = inGrid ? event.clientY : event.clientX;
      const delta =
        position < (inGrid ? bounds.top : bounds.left) + 18 ? -18 : position > (inGrid ? bounds.bottom : bounds.right) - 18 ? 18 : 0;
      if (inGrid) list!.scrollTop += delta;
      else list!.scrollLeft += delta;
      // Keep a target while the pointer crosses the narrow gutter between tiles.
      const hit = board.owner.elementFromPoint(event.clientX, event.clientY);
      if (hit === list && marked) return;
      const closest = hit?.closest<HTMLElement>("[data-page]");
      if (marked) delete marked.dataset.insert;
      marked = closest && list!.contains(closest) ? closest : undefined;
      destination = marked ? Number(marked.dataset.page) : index;
      if (marked && destination !== index) marked.dataset.insert = destination < index ? "before" : "after";
    }
    /** Clear feedback on cancellation, including pointer loss and a closing sheet. */
    function stop(): void {
      controller.abort();
      delete tile.dataset.lifted;
      if (marked) delete marked.dataset.insert;
      if (tile.hasPointerCapture(down.pointerId)) tile.releasePointerCapture(down.pointerId);
      if (dragging) {
        const click = tile.onclick;
        tile.onclick = null;
        board.win.setTimeout(() => {
          tile.onclick = click;
        }, 0);
      }
    }
    board.win.addEventListener("pointermove", track, options);
    board.win.addEventListener(
      "pointerup",
      event => {
        if (event.pointerId !== down.pointerId) return;
        track(event);
        stop();
        if (dragging && destination !== index) move(destination);
      },
      options
    );
    board.win.addEventListener(
      "pointercancel",
      event => {
        if (event.pointerId === down.pointerId) stop();
      },
      options
    );
    // Focus moves from the canvas to the tile on pointerdown. Only window blur cancels capture.
    board.win.addEventListener("blur", stop, { signal: controller.signal });
    board.win.addEventListener(
      "keydown",
      event => {
        if (event.key === "Escape") stop();
      },
      options
    );
    board.lifetime.signal.addEventListener("abort", stop, { signal: controller.signal });
    board.panel?.addEventListener("close", stop, { signal: controller.signal });
  };
}
