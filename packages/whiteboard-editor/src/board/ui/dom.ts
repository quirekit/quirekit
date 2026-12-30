import type { WhiteboardControl } from "../types";
import { glyph } from "./glyphs";
import type { Board } from "../session";

/** @param board - Workspace. @param tag - Semantic tag. @param name - Local class. @param text - Literal content. @returns Detached control. */
export function node<T extends keyof HTMLElementTagNameMap>(board: Board, tag: T, name = "", text = ""): HTMLElementTagNameMap[T] {
  const element = board.owner.createElement(tag);
  element.className = name;
  element.textContent = text;
  return element;
}

/** @param board - Workspace. @param label - Accessible label. @param icon - Trusted registry name. @param action - Local command. @param show - Include visible label. @returns Accessible control. */
export function button(board: Board, label: string, icon: string, action: () => void, show = false): HTMLButtonElement {
  const button = node(board, "button", "qk-board-button");
  button.type = "button";
  button.title = label;
  button.setAttribute("aria-label", label);
  const svg = glyph(icon);
  // The registry contains packaged SVG only. Never interpolate document strings into markup.
  if (svg) button.innerHTML = svg;
  if (show || !svg) button.append(node(board, "span", "", label));
  button.onclick = action;
  return button;
}

/**
 * @param board - Surface with optional host control slots.
 * @param controls - Pending outlets for the current toolbar.
 * @param label - Localized action.
 * @param icon - Shared icon registry name.
 * @param execute - Owned by the board, independent of the rendering framework.
 * @param disabled - Whether activation is unavailable.
 * @param menu - Whether this control opens an action menu.
 * @returns Host button outlet or an accessible standalone button.
 */
export function iconControl(
  board: Board,
  controls: WhiteboardControl[],
  label: string,
  icon: string,
  execute: () => void,
  disabled = false,
  menu = false
): HTMLElement {
  if (!board.options.onControls) {
    const native = button(board, label, icon, execute);
    native.disabled = disabled;
    if (menu) native.setAttribute("aria-haspopup", "menu");
    return native;
  }
  const target = node(board, "span", "qk-board-slot");
  controls.push({ target, label, icon, kind: "button", disabled, execute, menu });
  return target;
}

/** @param board - Workspace. @param kind - Panel identity. @param title - Panel heading. @returns Mounted local panel. */
export function panel(board: Board, kind: string, title: string): HTMLDivElement {
  board.closePanel();
  const pane = node(board, "div", "qk-board-panel qk-board-" + kind);
  const heading = node(board, "div", "qk-board-heading");
  heading.append(
    node(board, "strong", "", title),
    button(board, board.t("关闭", "Close"), "close", () => {
      board.closePanel();
      board.root.focus({ preventScroll: true });
    })
  );
  pane.append(heading);
  board.panel = pane;
  board.root.dataset.panel = kind;
  board.root.append(pane);
  return pane;
}

/**
 * @param board - 当前编辑器，只在显示提示时访问宿主窗口。
 * @returns 替换场景、销毁或提示到期时，释放同一个计时器和提示节点。
 */
export function boardWarning(board: Board) {
  let timer: number | undefined;
  let alert: HTMLDivElement | undefined;

  /** 提示属于产生它的场景，切换文件时立即移除。 */
  function clear(): void {
    if (timer !== undefined) board.win.clearTimeout(timer);
    timer = undefined;
    alert?.remove();
    alert = undefined;
  }

  /**
   * @param message - 已翻译的操作提示。
   */
  function show(message: string): void {
    clear();
    alert = node(board, "div", "qk-board-warning", message);
    alert.role = "alert";
    board.root.append(alert);
    timer = board.win.setTimeout(clear, 4500);
  }
  return { show, clear };
}
