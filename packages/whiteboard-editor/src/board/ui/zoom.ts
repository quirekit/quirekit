import type { Board } from "../session";
import type { WhiteboardControl } from "../types";
import { button, iconControl, node, panel } from "./dom";

/** @param board - Mounted editor. @param bar - Full-width controls or the narrow percentage trigger. @param slots - Persistent workspace controls. */
export function zoomControls(board: Board, bar: HTMLElement, slots: WhiteboardControl[]): void {
  const title = board.t("缩放选项", "Zoom options");
  const trigger = button(board, title, "maximize", toggle);
  trigger.classList.add("qk-board-zoom-picker");
  trigger.setAttribute("aria-expanded", "false");
  let openReset: HTMLButtonElement | undefined;

  /** @param row - Inline or popup actions. @param compact - Offer fit directly in the popup. @returns The live percentage/reset control. */
  function actions(row: HTMLElement, compact: boolean): HTMLButtonElement {
    const action = compact ? button : (owner: Board, name: string, icon: string, execute: () => void) => iconControl(owner, slots, name, icon, execute);
    const reset = button(board, board.t("重置缩放", "Reset zoom"), "maximize", () => board.zoom(1 / board.camera.k));
    reset.classList.add("qk-board-reset");
    row.append(
      action(board, board.t("缩小", "Zoom out"), "minus", () => board.zoom(0.8)),
      reset,
      action(board, board.t("放大", "Zoom in"), "plus", () => board.zoom(1.25))
    );
    if (compact || !board.root.closest(".qk-whiteboard-editor")?.querySelector(".qk-whiteboard-editor__footer")) {
      row.append(button(board, board.t("适应画布", "Fit to screen"), "maximize", () => {
        if (compact) board.closePanel();
        board.fit();
        if (compact) trigger.focus({ preventScroll: true });
      }, compact));
    }
    return reset;
  }

  /** Use the board's transient panel so opening pages or tools always closes zoom. */
  function toggle(): void {
    if (board.root.dataset.panel === "zoom") return board.closePanel();
    const pane = panel(board, "zoom", title);
    const row = node(board, "div", "qk-board-zoom-actions");
    openReset = actions(row, true);
    pane.append(row);
    trigger.setAttribute("aria-expanded", "true");
    pane.addEventListener("close", () => {
      openReset = undefined;
      trigger.setAttribute("aria-expanded", "false");
    }, { once: true });
    board.refreshZoom();
    openReset.focus({ preventScroll: true });
  }

  const reset = actions(bar, false);
  bar.append(trigger);
  board.refreshZoom = () => {
    const value = Math.round(board.camera.k * 100) + "%";
    if (reset.textContent !== value) reset.textContent = value;
    if (trigger.textContent !== value) {
      trigger.textContent = value;
      trigger.setAttribute("aria-description", value);
    }
    if (openReset && openReset.textContent !== value) openReset.textContent = value;
  };
}
