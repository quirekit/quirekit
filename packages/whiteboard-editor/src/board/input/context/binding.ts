import { placeDiagram } from "../../files/diagram/place";
import { createQuireSelectionGesture } from "@quirekit/ui";
import { area, center, pick, scenePoint } from "../../model/geometry";
import type { Point } from "../../model/types";
import type { Board } from "../../session";
import type { WhiteboardContextMenu } from "../../types";
import type { bindClipboard } from "../clipboard";
import { standaloneMenu } from "../../ui/menu";
import { inLoop } from "../pointer/lasso";
import { canvasPoint } from "../coordinates";
import { contextCommands } from "./commands";

/** @param board - Active workspace. @returns Visible client point anchored to the selected artwork or viewport center. */
function keyboardPoint(board: Board): Point {
  const { camera, canvas } = board,
    rect = canvas.getBoundingClientRect();
  const at = board.selected.size ? center(area(board.selection)) : board.at;
  const x = camera.x + at.x * camera.k,
    y = camera.y + at.y * camera.k;
  return {
    x: rect.left + rect.width * Math.min(1, Math.max(0, x / Math.max(1, canvas.clientWidth))),
    y: rect.top + rect.height * Math.min(1, Math.max(0, y / Math.max(1, canvas.clientHeight)))
  };
}

/**
 * @param board - Per-mount canvas and keyboard owner.
 * @param clipboard - Shared native transfer actions.
 * @param gallery - Local collection opener.
 */
export function bindContext(board: Board, clipboard: ReturnType<typeof bindClipboard>, gallery: (create?: boolean) => void): void {
  const { canvas, root } = board;
  const onContextMenu = board.options.onContextMenu ?? standaloneMenu(board);
  let sequence = 0;

  board.selectionMenu = point => open(point, true);
  const conversion = board.services.conversion;
  if (conversion) board.tableMenu = (text, rows, plain) => {
    const items: ReturnType<typeof contextCommands>["items"] = [];
    const actions = new Map<string, () => void>([["plain", plain]]);
    for (const [mode, label] of [
      ["bar", board.t("柱状图", "Bar chart")], ["line", board.t("折线图", "Line chart")],
      ["radar", board.t("雷达图", "Radar chart")]
    ] as const) {
      if (mode === "radar" && (rows < 3 || rows > 16)) continue;
      items.push({ value: mode, label });
      actions.set(mode, () => {
        const parts = conversion.chart(text, mode);
        if (!parts || !placeDiagram(board, parts)) board.warn(board.t("图表过大", "Chart too large"));
      });
    }
    items.push({ value: "plain", label: board.t("粘贴为文本", "Paste as text") });
    open(undefined, false, { items, actions });
  };
  /** @param pasted - Native table paste options. @param client - Viewport anchor. @param keep - The selection toolbar owns the target, irrespective of its position. */
  function open(client?: Point, keep = false, pasted?: ReturnType<typeof contextCommands>): void {
    if (board.composing || board.dragging || board.lifetime.signal.aborted) return;
    root.focus({ preventScroll: true });
    board.closePanel();
    const point = client ?? keyboardPoint(board);
    const at = keep ? center(area(board.selection)) : scenePoint(board.camera, canvasPoint(canvas, point));
    // Picking only on pointer invocation preserves a keyboard multi-selection even when its center is blank.
    if (client && !keep && !board.readOnly && !inLoop(board.loop, at)) {
      const target = pick(board.scene.elements, at, 4 / board.camera.k);
      if (target && board.tool !== "selection") board.choose("selection");
      if (target && !board.selected.has(target.id)) board.select([target.id]);
      else if (!target && board.selected.size) board.select([]);
    }
    const { items, actions } = pasted ?? contextCommands(board, at, clipboard, gallery);
    const {
      selected,
      readOnly,
      book: { current }
    } = board;
    /** Invalidate first, since closing or focusing can synchronously open a different menu. */
    function dismiss(): void {
      if (board.dismissContext !== dismiss) return;
      board.dismissContext = undefined;
      onContextMenu(undefined);
    }
    // Reserve the menu's width and edge padding even if neither side of the pointer fits.
    // Only the floating anchor moves. Paste and insert retain the original canvas point.
    const viewport = board.win.innerWidth;
    const width = Math.min(228, Math.max(0, viewport - 16));
    const reserve = width + 16;
    const right = point.x + reserve <= viewport || point.x <= viewport / 2;
    const x = right ? Math.min(point.x, viewport - reserve) : Math.max(point.x, reserve);
    const request: WhiteboardContextMenu = {
      id: ++sequence,
      point: { x, y: point.y },
      width,
      placement: right ? "right-start" : "left-start",
      items,
      label: pasted ? board.t("粘贴表格", "Paste table") : selected.size ? board.t("选区操作", "Selection actions") : board.t("画布操作", "Canvas actions"),
      /** Restore keyboard ownership only for dismissal of the current menu. */
      close() {
        if (board.dismissContext !== dismiss) return;
        dismiss();
        // Return keyboard ownership as soon as the menu unmounts. Some hosts defer portal removal to the next frame.
        /** Leave focus with an outside control if it claimed the dismissal. */
        const restore = () => {
          if (root.isConnected && !board.dismissContext && board.owner.activeElement === board.owner.body)
            root.focus({ preventScroll: true });
        };
        board.win.queueMicrotask(restore);
        board.win.requestAnimationFrame(restore);
      },
      /** @param value - Requested menu action. */
      select(value) {
        if (board.dismissContext !== dismiss) return;
        dismiss();
        if (
          board.lifetime.signal.aborted ||
          board.composing ||
          board.dragging ||
          board.editing ||
          board.selected !== selected ||
          board.book.current !== current ||
          board.readOnly !== readOnly
        )
          return;
        root.focus({ preventScroll: true });
        actions.get(value)?.();
      }
    };
    board.dismissContext = dismiss;
    onContextMenu(request);
  }
  canvas.oncontextmenu = event => {
    if (event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    open({ x: event.clientX, y: event.clientY });
  };
  root.addEventListener("keydown", event => {
    if (event.target !== root || event.isComposing || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
    event.preventDefault();
    event.stopPropagation();
    open();
  });
  /** @param event - A hold can put a portalled menu directly under the finger. Suppress only its release tap. */
  function finishHold(event: TouchEvent): void {
    if (event.cancelable) event.preventDefault();
  }
  /** A cancelled touch must not consume the next tap on the canvas. */
  function resetHold(): void {
    canvas.removeEventListener("touchend", finishHold);
  }
  canvas.addEventListener("touchcancel", resetHold, { signal: board.lifetime.signal });
  // Pointer events own each ink stroke. Cancel native multi-tap recognition at
  // the first contact, before WebKit can treat two short strokes as a word selection.
  canvas.addEventListener("touchstart", event => {
    resetHold();
    if (board.tool === "freedraw" && !board.readOnly && event.cancelable) event.preventDefault();
  }, { passive: false, signal: board.lifetime.signal });
  canvas.addEventListener("selectstart", event => event.preventDefault(), { signal: board.lifetime.signal });
  // Only a still selection gesture may become a hold. Never take a brush stroke or a two-finger zoom.
  const hold = createQuireSelectionGesture({
    target: canvas,
    pointerTypes: ["touch"],
    longPressDelay: 520,
    movementThreshold: 4,
    ignore: () => board.composing || (board.tool !== "selection" && board.tool !== "hand" && !board.loop),
    /** @param detail - Captured finger and the initial touch point. */
    onLongPressStart({ pointerId, origin }) {
      if (!canvas.hasPointerCapture(pointerId) || (board.tool !== "hand" && !board.dragging)) return;
      board.cancel();
      canvas.addEventListener("touchend", finishHold, { once: true, passive: false, signal: board.lifetime.signal });
      open(origin);
    }
  });
  board.lifetime.signal.addEventListener("abort", () => hold.destroy(), { once: true });
}
