import type { Tool } from "../model/types";
import type { Board } from "../session";
import { button, node, panel } from "./dom";
import { shortcut } from "./selection";

/**
 * Represent only whole buttons between history and the picker, leaving space for the page strip.
 * @param board - Workspace.
 * @param tray - Drawing tools plus picker.
 * @param bar - Scrollable radio group.
 */
export function fitRail(board: Board, tray: HTMLElement, bar: HTMLElement): void {
  const h = board.root.clientHeight;
  const vertical = board.root.clientWidth > 680 && h > 520;
  const available = h - 164;
  // Three tool groups have a seven-pixel divider. A short rail uses even rows without dividers.
  const height = Math.min(36, Math.floor((available - 21 + 2) / Math.max(1,board.palette.length)) - 2);
  const overflow = vertical && height < 32;
  tray.toggleAttribute("data-overflow", overflow);
  bar.style.setProperty("--board-tool-size", Math.max(32, height) + "px");
  bar.style.maxHeight = overflow ? Math.floor((available - 38 + 2) / 34) * 34 - 2 + "px" : "";
  if (overflow) {
    const active = bar.querySelector<HTMLElement>('[aria-checked=true]');
    if (active) bar.scrollTop = Math.max(active.offsetTop + active.offsetHeight - bar.clientHeight, Math.min(bar.scrollTop, active.offsetTop));
  }
}

/** @param board - Workspace. */
export function help(board: Board): void {
  const t = board.t.bind(board);
  // A toolbar click can leave the keyboard on a different embedded board.
  board.root.focus({ preventScroll: true });
  const pane = panel(board, "help", t("画布操作", "Canvas controls"));
  const touch = board.win.matchMedia("(pointer: coarse)").matches;
  const gestures = node(board, "dl");

  /** @param action - Canvas action. @param input - How to perform it with the primary pointer. */
  function gesture(action: string, input: string): void {
    gestures.append(node(board, "dt", "", action), node(board, "dd", "", input));
  }
  if (!board.readOnly) gesture(t("编辑文字", "Edit text"), touch ? t("轻点两次", "Double-tap") : t("双击", "Double-click"));
  gesture(t("打开菜单", "Open menu"), touch ? t("长按", "Long press") : t("右键单击", "Right-click"));
  if (!board.fixedViewport) {
    gesture(t("平移画布", "Pan"), touch ? t("双指滑动", "Two-finger drag") : t("滚动", "Scroll"));
    gesture(t("缩放画布", "Zoom"), touch ? t("双指捏合", "Pinch") : t("Ctrl + 滚轮", "Ctrl + scroll"));
  }
  pane.append(gestures, node(board, "strong", "", t("键盘快捷键", "Keyboard shortcuts")));

  /** @param action - Localized command. @param keys - Shortcut shown alongside it. */
  function binding(action: string, keys: string): void {
    const row = node(board, "div", "qk-board-shortcut", action);
    row.append(node(board, "kbd", "", keys));
    pane.append(row);
  }
  if (!board.readOnly) {
    for (const [, zh, en, , key] of board.palette) {
      if (key) binding(t(zh, en), key);
    }
    binding(t("增减选择", "Toggle selection"), t("Shift + 单击", "Shift + click"));
    if (board.palette.some(([tool]) => tool === "line" || tool === "arrow")) {
      binding(t("结束折线", "Finish line"), "Enter");
      binding(t("添加折点", "Add point"), t("Alt + 单击线段", "Alt + click line"));
      binding(t("删除折点", "Remove point"), t("Alt + 单击折点", "Alt + click point"));
    }
    binding(t("上移一层 / 下移一层", "Forward / Backward"), "] / [");
    binding(t("移到顶层 / 移到底层", "Front / Back"), "Shift+] / Shift+[");
    binding(t("组合 / 取消组合", "Group / Ungroup"), shortcut(board, "G") + " / " + shortcut(board, "G", true));
    binding(t("创建副本", "Duplicate"), shortcut(board, "D"));
  }
  binding(t("搜索白板", "Search board"), shortcut(board, "F"));
}

/** @param board - Canvas owner. @param choose - Same dispatcher as the scrollable strip. @returns A labelled grid trigger for compact surfaces. */
export function palette(board: Board, choose: (tool: Tool) => void): HTMLButtonElement {
  const title = board.t("全部绘图工具", "All drawing tools");
  const trigger = button(board, title, "pencilRuler", () => {
    if (board.root.dataset.panel === "palette") return board.closePanel();
    const pane = panel(board, "palette", title);
    const grid = node(board, "div", "qk-board-tool-grid");
    for (const [tool, zh, en, icon] of board.palette) {
      const option = button(
        board,
        board.t(zh, en),
        icon,
        () => {
          board.closePanel();
          choose(tool);
        },
        true
      );
      option.setAttribute("aria-pressed", String(board.tool === tool));
      grid.append(option);
    }
    pane.append(grid);
    trigger.setAttribute("aria-expanded", "true");
    pane.addEventListener("close", () => trigger.setAttribute("aria-expanded", "false"), { once: true });
    grid.querySelector<HTMLButtonElement>("[aria-pressed=true]")?.focus({ preventScroll: true });
  });
  trigger.classList.add("qk-board-tool-picker");
  trigger.setAttribute("aria-expanded", "false");
  return trigger;
}

/**
 * @param board - Mounted workspace, including the preset selected in its brush menu.
 * @param bar - The same radio controls serve the rail and the compact dock.
 * @returns Refresh the dock shortcut separately from the active mode.
 */
export function trackTools(board: Board, bar: HTMLElement) {
  let recent: Tool | undefined;
  let previousTool = board.tool, previousBrush = board.brush;

  /** A finished shape returns to selection. Keep its button available for a second gesture. */
  return function updateTools(): void {
    const { tool, brush } = board;
    if (tool !== "selection" && tool !== "freedraw") recent = tool === "eraser" ? undefined : tool;
    bar.querySelectorAll("button").forEach(control => {
      const checked = control.dataset.tool === tool;
      control.toggleAttribute("data-recent", !!recent && control.dataset.tool === recent);
      if (checked && control.getAttribute("aria-checked") !== "true") {
        // Reveal a tool selected by shortcut without scrolling the embedding document.
        bar.scrollLeft = Math.max(control.offsetLeft + control.offsetWidth - bar.clientWidth, Math.min(bar.scrollLeft, control.offsetLeft));
        bar.scrollTop = Math.max(control.offsetTop + control.offsetHeight - bar.clientHeight, Math.min(bar.scrollTop, control.offsetTop));
      }
      control.setAttribute("aria-checked", String(checked));
    });
    if (tool !== previousTool || brush !== previousBrush) {
      previousTool = tool;
      previousBrush = brush;
      board.registry.emit("toolUpdate", { tool, brush });
    }
  };
}

/**
 * Track the space available to the palette and the selection toolbar until the board closes.
 * @param board - Mounted workspace and its lifetime.
 * @param controls - The history and action groups, floating toolbar and drawing rail.
 * @param measure - Recheck overflow when the toolbar size changes.
 */
export function observeControls(
  board: Board,
  controls: { top: HTMLElement; more: HTMLElement; style: HTMLElement; tray: HTMLElement; bar: HTMLElement },
  measure: () => void
): void {
  const { top, more, style, tray, bar } = controls;
  const observer = new ResizeObserver(entries => {
    for (const entry of entries) {
      if (entry.target === style) {
        measure();
        const size = entry.borderBoxSize[0];
        if (size && size.inlineSize) {
          board.actionSize = { width: size.inlineSize, height: size.blockSize };
          style.style.setProperty("--board-half", size.inlineSize / 2 + "px");
          board.draw();
        }
      } else if (entry.target === top || entry.target === more) {
        // Locale and plugin choices change the space reserved by each header group.
        const side = entry.target === top ? "left" : "right";
        const inset = 18 + Math.ceil(entry.borderBoxSize[0]?.inlineSize ?? 0) + 10;
        board.headerSpace[side] = inset;
        style.style.setProperty("--board-" + side, inset + "px");
        if (board.selected.size) board.draw();
      } else {
        fitRail(board, tray, bar);
      }
    }
  });
  observer.observe(top);
  observer.observe(more);
  observer.observe(style);
  observer.observe(bar);
  observer.observe(board.root);
  board.lifetime.signal.addEventListener("abort", () => observer.disconnect(), { once: true });
}
