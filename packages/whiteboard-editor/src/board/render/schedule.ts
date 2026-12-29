import type { Board } from "../session";

/** @param board - Mounted workspace. @returns Coalesced painting and immediate tool-state publication for this instance. */
export function schedulePresentation(board: Board) {
  let frame = 0, reportedZoom = 1;

  /** Report only the state exposed by the host contract. */
  function publish(): void {
    reportedZoom = board.camera.k;
    board.options.onStateChange?.({ tool: board.tool, zoom: reportedZoom, composing: board.composing });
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
