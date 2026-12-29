import type { Board } from "../session";
import { dropPoint, insertAsset, placementPreview } from "./placement";
import type { Asset } from "./types";

/**
 * Own one gesture for the visible grid, including personal and imported items.
 * @param board - Receiving workspace.
 * @param pane - Panel owning the pointer lifecycle.
 * @param grid - Scrollable tile container.
 * @param entries - Same source used to draw each visible tile.
 * @param status - Gallery instructions and feedback for unsuccessful releases.
 * @returns Cancel a pending gesture before replacing the results.
 */
export function bindAssetDrag(
  board: Board,
  pane: HTMLElement,
  grid: HTMLElement,
  entries: WeakMap<HTMLElement, Asset>,
  status: HTMLElement
): () => void {
  let cancel: (() => void) | undefined;
  let suppressClick = false;
  const hint = status.textContent;

  // Pointer capture can send a synthetic click back to the tile even after an invalid drop.
  grid.addEventListener(
    "click",
    event => {
      if (suppressClick && event.detail) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true
  );
  grid.addEventListener(
    "touchmove",
    event => {
      if (pane.hasAttribute("data-placing") && event.cancelable) event.preventDefault();
    },
    { passive: false }
  );
  grid.oncontextmenu = event => {
    if (cancel && (event.target as Element).closest(".qk-board-tile")) event.preventDefault();
  };
  grid.ondragstart = event => {
    if (cancel) event.preventDefault();
  };

  grid.onpointerdown = down => {
    if (down.button !== 0 || !down.isPrimary || board.readOnly || board.composing || board.dragging) return;
    suppressClick = false;
    const tile = (down.target as Element).closest<HTMLElement>(".qk-board-tile");
    const asset = tile && entries.get(tile);
    if (!tile || !asset) return;
    if (status.textContent !== hint) status.textContent = hint;
    const events = new AbortController();
    const { signal } = events;
    const touch = down.pointerType === "touch";
    let preview: ReturnType<typeof placementPreview> | undefined;
    let moved = false;
    let timer = 0;

    /** @param event - First intentional drag point or a held touch. */
    const lift = (event: PointerEvent): void => {
      if (preview) return;
      board.win.clearTimeout(timer);
      board.dragging = suppressClick = true;
      pane.dataset.placing = "";
      tile.dataset.lifted = "";
      preview = placementPreview(board, asset);
      preview.move(event);
    };

    /** @param event - Latest captured point, including the final position on release. */
    function track(event: PointerEvent): void {
      if (event.pointerId !== down.pointerId) return;
      const dx = event.clientX - down.clientX,
        dy = event.clientY - down.clientY;
      if (!moved && Math.hypot(dx, dy) < (touch ? 8 : 5)) return;
      moved = true;
      // Reserve clearly vertical swipes for scrolling until a hold has lifted the artwork.
      if (!preview && touch && Math.abs(dy) > Math.abs(dx) * 1.5) return discard();
      if (preview) preview.move(event);
      else lift(event);
    }

    /** Restore the gallery before releasing the pointer or transferring focus to the canvas. */
    const stop = (): void => {
      events.abort();
      cancel = undefined;
      board.win.clearTimeout(timer);
      if (preview) {
        preview.remove();
        board.dragging = false;
        delete pane.dataset.placing;
        delete tile.dataset.lifted;
      }
      if (tile.hasPointerCapture(down.pointerId)) tile.releasePointerCapture(down.pointerId);
    };

    /** Drop the gesture without inserting or running the tile's click handler. */
    function discard(): void {
      suppressClick = true;
      stop();
    }

    cancel = discard;
    tile.setPointerCapture(down.pointerId);
    // Capture can move from the tile to the surface before release. Follow the original pointer
    // in this window until up or cancellation, even if its new target consumes the event.
    const listen = { signal, capture: true };
    board.win.addEventListener(
      "pointermove",
      event => {
        if (event.pointerId !== down.pointerId) return;
        if (!(event.buttons & 1)) discard();
        else track(event);
      },
      listen
    );
    board.win.addEventListener(
      "pointerup",
      event => {
        if (event.pointerId !== down.pointerId) return;
        track(event);
        if (signal.aborted) return;
        const point = moved && preview && dropPoint(board, event);
        stop();
        if (point) insertAsset(board, asset, point);
        else if (moved && preview) status.textContent = board.t("未放置，请拖到画布上", "Not placed. Drag onto the canvas.");
      },
      listen
    );
    board.win.addEventListener(
      "pointercancel",
      event => {
        if (event.pointerId === down.pointerId) discard();
      },
      listen
    );
    board.win.addEventListener("blur", discard, { signal });
    board.win.addEventListener("pointerdown", discard, listen);
    board.win.addEventListener(
      "keydown",
      event => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        discard();
      },
      listen
    );
    if (touch) timer = board.win.setTimeout(() => lift(down), 260);
  };
  pane.addEventListener("close", () => cancel?.(), { once: true });
  return () => cancel?.();
}
