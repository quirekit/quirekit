import type { Board } from "../../session";
import type { Item } from "../../model/types";
import { iconControl, node } from "../../ui/dom";
import type { WhiteboardControl } from "../../types";

/** @param board - Workspace. @param reset - Reset only independent text. @returns Bounds and actions outside the native input. */
export function editingFrame(board: Board, reset?: () => void): HTMLElement {
  const frame = node(board, "div", "qk-board-text-frame");
  board.root.append(frame);
  if (reset) {
    for (const side of ["n", "s", "w", "e"]) {
      const edge = node(board, "span", "qk-board-text-edge");
      edge.dataset.side = side;
      frame.append(edge);
    }
    const tools = node(board, "div", "qk-board-text-tools qk-board-bar");
    const controls: WhiteboardControl[] = [];
    tools.append(iconControl(board, controls, board.t("恢复自动宽度", "Restore auto width"), "moveHorizontal", reset));
    tools.onpointerdown = tools.onmousedown = (event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    // Touch WebKit suppresses click after cancelling pointerdown to preserve IME focus.
    tools.addEventListener(
      "touchend",
      (event) => {
        if (event.changedTouches.length !== 1 || event.touches.length || tools.hidden) return;
        const { clientX, clientY } = event.changedTouches[0]!;
        if (!tools.contains(board.owner.elementFromPoint(clientX, clientY))) return;
        event.preventDefault();
        reset();
      },
      { passive: false }
    );
    frame.append(tools);
    board.options.onControls?.("textWidth", controls);
  }
  return frame;
}

/** @param board - Editing session. @param item - Laid out object in scene space. @param hintWidth - Placeholder span when empty. */
export function placeFrame(board: Board, item: Item, hintWidth: number): void {
  const frame = board.editing?.nextElementSibling;
  if (!(frame instanceof HTMLElement) || !frame.classList.contains("qk-board-text-frame")) return;
  const { x, y, k } = board.camera;
  const left = x + item.x * k,
    top = y + item.y * k;
  const width = Math.max(item.width, hintWidth) * k;
  Object.assign(frame.style, {
    left: left + "px",
    top: top + "px",
    width: width + "px",
    height: item.height * k + "px",
    transform: "rotate(" + Number(item.angle ?? 0) + "rad)"
  });
  const tools = frame.querySelector<HTMLElement>(".qk-board-text-tools");
  if (!tools) return;
  tools.hidden = item.autoResize !== false || board.dragging;
  // Align by the button's actual center on both touch and pointer layouts.
  tools.style.left = Math.max(30 - left, Math.min(width / 2, board.root.clientWidth - left - 30)) + "px";
  // Keep a complete move target between the text and the automatic width action.
  tools.style.top = top >= 76 ? "calc(-1 * var(--edge-depth) - 4px)" : "calc(100% + var(--edge-depth) + 4px)";
  tools.style.transform = top >= 76 ? "translate(-50%, -100%)" : "translateX(-50%)";
}
