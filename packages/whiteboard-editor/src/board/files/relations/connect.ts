import { canvasPoint } from "../../input/coordinates";
import { pick, scenePoint } from "../../model/geometry";
import type { Item, Point } from "../../model/types";
import type { Board } from "../../session";
import { node } from "../../ui/dom";
import { glyph } from "../../ui/glyphs";
import { referenceFor } from "../reference";

/** Connection being drawn from one file card. */
export interface PendingConnection {
  /** Source card. */ readonly item: Item;
  /** Pointer in scene units. */ readonly point: Point;
  /** Card under the pointer that accepts the connection. */ readonly target?: Item | undefined;
}

/** @param board - Active workspace. @param layer - Screen-space parent. @returns A grip beside the selected file card and its pending line. */
export function connectionGrip(board: Board, layer: HTMLElement) {
  const grip = node(board, "button", "qk-board-connect");
  grip.type = "button";
  grip.innerHTML = glyph("arrowRight") ?? "";
  grip.hidden = true;
  const tip = node(board, "div", "qk-board-connect-tip");
  tip.setAttribute("role", "status");
  tip.hidden = true;
  layer.append(grip, tip);
  let item: Item | undefined, pending: PendingConnection | undefined;
  let gesture: AbortController | undefined, press: Point | undefined, lingering = 0;

  /** @param event - Captured pointer. @returns Local position in CSS pixels. */
  function local(event: PointerEvent): Point {
    return canvasPoint(board.canvas, { x: event.clientX, y: event.clientY });
  }

  /** Hide the explanation beside the pointer. */
  function clearTip(): void {
    board.win?.clearTimeout(lingering);
    tip.hidden = true;
  }

  /** Release this gesture without calling the host. */
  function stop(): void {
    if (!gesture) return;
    gesture.abort();
    gesture = press = pending = undefined;
    clearTip();
    board.dragging = false;
    delete board.root.dataset.drag;
    board.draw();
  }

  /** @param from - Source card. @param to - Accepted card, or undefined to let the host offer a choice. */
  function connect(from: Item, to: Item | undefined): void {
    const source = referenceFor(from), target = to && referenceFor(to);
    if (source && (!to || target)) void board.sources.perform(signal => board.sources.source?.connect?.(source, target || undefined, signal));
  }

  /** @param event - Pointer sample. Refused cards explain themselves beside the pointer. */
  function move(event: PointerEvent): void {
    // Permission, page and tool changes cancel through the shared drag state.
    if (!board.dragging || !item || !press) return stop();
    const at = local(event);
    if (!pending && Math.hypot(at.x - press.x, at.y - press.y) < 4) return;
    const point = scenePoint(board.camera, at);
    const hit = pick(board.scene.elements, point, 4 / board.camera.k);
    const from = referenceFor(item)!, to = hit && hit.id !== item.id && board.sources.available(hit) ? referenceFor(hit) : undefined;
    const reason = to && (to.fileId === from.fileId
      ? board.t("这是同一份文件", "This is the same file")
      : board.sources.source?.canConnect?.(from, to));
    pending = { item, point, target: to && !reason ? hit : undefined };
    tip.hidden = !to;
    if (to) {
      tip.textContent = reason || board.t("松开后引用到这份文件", "Release to use it in this file");
      tip.toggleAttribute("data-refused", !!reason);
      tip.style.transform = `translate(${at.x + 14}px,${at.y + 14}px)`;
    }
    board.draw();
  }

  grip.onpointerdown = event => {
    event.stopPropagation();
    if (event.button || !item || board.dragging || board.composing) return;
    event.preventDefault();
    grip.setPointerCapture(event.pointerId);
    press = local(event);
    clearTip();
    board.dragging = true;
    board.root.dataset.drag = "connect";
    gesture = new AbortController();
    const { signal } = gesture, { pointerId } = event;
    grip.addEventListener("pointermove", e => { if (e.pointerId === pointerId) move(e); }, { signal });
    grip.addEventListener("pointercancel", stop, { signal });
    grip.addEventListener("lostpointercapture", stop, { signal });
    board.lifetime.signal.addEventListener("abort", stop, { signal });
    board.owner.addEventListener("keydown", e => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      stop();
    }, { signal, capture: true });
    grip.addEventListener("pointerup", e => {
      if (e.pointerId !== pointerId) return;
      const from = item, target = pending?.target, still = !pending && board.dragging;
      const refused = !target && !tip.hidden;
      stop();
      // Releasing on a refused card would otherwise look like nothing happened.
      if (refused) {
        tip.hidden = false;
        lingering = board.win?.setTimeout(clearTip, 4000) ?? 0;
      }
      if (from && (target || still)) connect(from, target);
    }, { signal });
  };
  // A pointer click already ended above. Only keyboard and assistive activation arrive with no pointer detail.
  grip.onclick = event => {
    if (!event.detail && item) connect(item, undefined);
  };

  return {
    /** @returns The line in progress. */
    get pending(): PendingConnection | undefined {
      return pending;
    },
    /** @param next - Selected card, or undefined when it cannot be connected. @param at - Right edge center in CSS pixels. */
    place(next: Item | undefined, at?: Point): void {
      if (gesture) {
        if (!board.dragging) stop();
        else return;
      }
      if (item?.id !== next?.id) clearTip();
      item = next;
      grip.hidden = !next || !at;
      if (!at) return;
      const label = board.t("引用到其他文件", "Use in another file");
      if (grip.title !== label) {
        grip.title = label;
        grip.setAttribute("aria-label", label);
      }
      grip.style.transform = `translate(${Math.min(at.x + 28, board.root.clientWidth - 18)}px,${at.y}px) translate(-50%,-50%)`;
    }
  };
}
