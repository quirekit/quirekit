import { canvasPoint } from "../input/coordinates";
import type { WhiteboardPageMenu } from "../pages/types";
import type { Board } from "../session";
import type { WhiteboardContextMenu } from "../types";
import { button, node } from "./dom";

/** @param board - Standalone workspace without a framework overlay host. @returns Instance-local presentation of the same command list. */
export function standaloneMenu(board: Board) {
  let release: (() => void) | undefined;
  /** @param request - Current menu request or dismissal. @param opener - Owns repeated clicks on a page trigger. */
  return (request?: WhiteboardContextMenu | WhiteboardPageMenu, opener?: HTMLElement): void => {
    release?.();
    release = undefined;
    if (!request) return;
    const menu = node(board, "div", "qk-board-bar qk-board-context");
    menu.role = "menu";
    menu.tabIndex = -1;
    menu.setAttribute("aria-label", request.label);
    const controls: HTMLButtonElement[] = [];
    for (const row of request.items) {
      if (row.kind === "separator") {
        menu.append(node(board, "hr"));
        continue;
      }
      const control = button(board, row.label, row.icon ?? "", () => request.select(row.value), true);
      control.role = "menuitem";
      control.tabIndex = -1;
      control.disabled = !!row.disabled;
      if (row.tone) control.dataset.tone = row.tone;
      if (typeof row.shortcut === "string") control.append(node(board, "kbd", "", row.shortcut));
      if (!control.disabled) controls.push(control);
      menu.append(control);
    }
    menu.onkeydown = event => {
      event.stopPropagation();
      const i = controls.indexOf(board.owner.activeElement as HTMLButtonElement);
      if (event.key === "Tab" || event.key === "Escape") {
        event.preventDefault();
        request.close();
        return;
      }
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const next =
        event.key === "Home"
          ? 0
          : event.key === "End"
          ? controls.length - 1
          : event.key === "ArrowDown"
          ? i + 1
          : i <= 0
          ? controls.length - 1
          : i - 1;
      controls[next % controls.length]?.focus();
    };
    board.root.append(menu);
    const p = canvasPoint(board.canvas, request.point);
    if ("kind" in request) {
      menu.style.maxWidth = request.width + "px";
      if (request.placement === "top-end") {
        p.x -= menu.offsetWidth;
        p.y -= menu.offsetHeight + 6;
      }
    }
    menu.style.left = Math.max(4, Math.min(p.x, board.root.clientWidth - menu.offsetWidth - 4)) + "px";
    menu.style.top = Math.max(4, Math.min(p.y, board.root.clientHeight - menu.offsetHeight - 4)) + "px";
    menu.focus({ preventScroll: true });
    const events = new AbortController();
    const options = { capture: true, signal: events.signal };
    /** @param event - New input owner, including focus transferred by the host. */
    function outside(event: Event): void {
      const path = event.composedPath();
      if (!path.includes(menu) && (!opener || !path.includes(opener))) request?.close();
    }
    board.owner.addEventListener("pointerdown", outside, options);
    board.owner.addEventListener("focusin", outside, options);
    release = () => {
      events.abort();
      menu.remove();
    };
  };
}
