import type { Board } from "../session";
import type { WhiteboardView } from "../types";

/** @param board - Mounted workspace. @returns Coalesced painting and immediate tool-state publication for this instance. */
export function schedulePresentation(board: Board) {
  let frame = 0, reportedZoom = 1;
  let last: WhiteboardView | undefined;

  /** Report only the state exposed by the host contract. */
  function publish(): void {
    reportedZoom = board.camera.k;
    board.options.onStateChange?.({ tool: board.tool, zoom: reportedZoom, composing: board.composing });
  }

  /** Many inputs move the camera. Compare it once after painting instead of notifying from each of them. */
  function publishView(): void {
    if (!board.viewListeners.size) {
      last = undefined;
      return;
    }
    const next = board.view, previous = last;
    if (previous && previous.pageId === next.pageId && previous.k === next.k && previous.fitted === next.fitted &&
        previous.point.x === next.point.x && previous.point.y === next.point.y) return;
    last = next;
    for (const listener of [...board.viewListeners]) {
      try { listener(next); } catch (error) { console.error(error); }
    }
  }

  /** Coalesce camera, asset and gesture samples into the same paint. */
  function draw(): void {
    if (frame || board.lifetime.signal.aborted) return;
    frame = board.win.requestAnimationFrame(() => {
      frame = 0;
      // Two contacts can move separately within a frame. Publish only the
      // painted scale, without walking the selection or refreshing the tools.
      if (reportedZoom !== board.camera.k) {
        publish();
        board.refreshZoom();
      }
      board.render();
      board.sources.views.settle();
      publishView();
    });
  }

  /** Tool, page and explicit zoom commands must update their controls immediately. */
  function state(): void {
    board.dismissContext?.();
    publish();
    board.refresh();
    draw();
  }

  board.lifetime.signal.addEventListener("abort", () => board.win.cancelAnimationFrame(frame), { once: true });
  return { draw, state };
}
