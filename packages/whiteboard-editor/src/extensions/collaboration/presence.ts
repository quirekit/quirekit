import { scenePoint, boxOf, canvasPoint } from "../../plugin";
import type { Board } from "../../plugin";
import type { Cursor } from "./types";

/** @param board - Active workspace. @param send - Room packet dispatcher. @param name - Host-provided label. @param signal - Room lifetime. @returns Transient state excluded from source, history and exports. */
export function presence(board: Board, send: (packet: object) => void, name: string, signal: AbortSignal) {
  const peers = new Map<string, Cursor>();
  let point = board.at,
    frame = 0;
  /** Coalesce high frequency pointer events and publish only the latest selection. */
  function publish(): void {
    if (frame) return;
    frame = board.win.requestAnimationFrame(() => {
      frame = 0;
      send({
        kind: "cursor",
        name: name.slice(0, 32),
        ...point,
        page: board.book.current.id,
        selection: [...board.selected].slice(0, 100)
      });
    });
  }
  board.canvas.addEventListener(
    "pointermove",
    (event) => {
      point = scenePoint(board.camera, canvasPoint(board.canvas, { x: event.clientX, y: event.clientY }));
      publish();
    },
    { signal }
  );
  board.selectionListeners.add(publish);
  const timer = board.win.setInterval(() => {
    for (const [actor, cursor] of peers)
      if (Date.now() - cursor.time > 16000) {
        peers.delete(actor);
        board.draw();
      }
    publish();
  }, 6000);
  signal.addEventListener(
    "abort",
    () => {
      board.win.cancelAnimationFrame(frame);
      board.win.clearInterval(timer);
      board.selectionListeners.delete(publish);
    },
    { once: true }
  );
  publish();
  return {
    publish,
    /** @param actor - Remote participant. @param cursor - Validated ephemeral data, or a leave message. */
    receive(actor: string, cursor?: Cursor) {
      if (!cursor) peers.delete(actor);
      else if (
        Number.isFinite(cursor.x) &&
        Number.isFinite(cursor.y) &&
        typeof cursor.name === "string" &&
        Array.isArray(cursor.selection) &&
        cursor.selection.length <= 100 &&
        peers.size < 100
      )
        peers.set(actor, { ...cursor, time: Date.now() });
      board.draw();
    },
    /** @param ctx - Current scene projection. */
    paint(ctx: CanvasRenderingContext2D) {
      const k = board.camera.k;
      for (const [actor, cursor] of peers) {
        if (cursor.page !== board.book.current.id) continue;
        ctx.save();
        ctx.fillStyle = ctx.strokeStyle = "hsl(" + actor.charCodeAt(0) * 53 + " 68% 42%)";
        ctx.lineWidth = 1.5 / k;
        const ids = new Set(cursor.selection);
        if (ids.size)
          for (const item of board.scene.elements)
            if (ids.has(item.id)) {
              const box = boxOf(item);
              ctx.strokeRect(box.x, box.y, box.width, box.height);
            }
        ctx.translate(cursor.x, cursor.y);
        ctx.scale(1 / k, 1 / k);
        ctx.fill(new Path2D("M0 0L5 17L9 10L16 8Z"));
        ctx.font = "12px sans-serif";
        ctx.fillText(cursor.name.slice(0, 32), 12, 22);
        ctx.restore();
      }
    }
  };
}
