import type { Board } from "../../session";
import { button, node, panel } from "../dom";
import type { WhiteboardControl } from "../../types";

/** @param board - Active canvas. @param title - Dialog action. @param value - Current value or editable sample. @param multiline - Accept pasted data. @param apply - Return an actionable error or commit successfully. */
export function promptFor(
  board: Board,
  title: string,
  value: string,
  multiline: boolean,
  apply: (source: string) => string | undefined | Promise<string | undefined>
): void {
  const pane = panel(board, "prompt", title);
  const field = node(board, "div", "qk-board-slot"),
    action = node(board, "div", "qk-board-slot"),
    alert = node(board, "div");
  const label = multiline ? board.t("插入", "Insert") : board.t("应用", "Apply");
  alert.role = "alert";
  pane.append(field, alert, action);
  /** @returns Current host-owned editable control. */
  function input() {
    return field.querySelector("input,textarea");
  }
  /** Keep invalid input available for correction. */
  async function submit(): Promise<void> {
    const entry = input();
    if (!entry || !pane.isConnected || board.readOnly) return;
    if (pane.ariaBusy === "true") return;
    pane.ariaBusy = "true";
    alert.textContent = board.t("正在生成…", "Rendering…");
    const error = await apply((entry as HTMLInputElement).value.trim());
    pane.ariaBusy = "false";
    if (board.panel !== pane) return;
    if (error) {
      alert.textContent = error;
      return;
    }
    board.closePanel();
    board.root.focus({ preventScroll: true });
  }
  if (board.options.onControls) {
    const control: WhiteboardControl = multiline
      ? { kind: "data", target: field, label: title, value }
      : { kind: "field", target: field, label: title, value, limit: 2000 };
    board.options.onControls("prompt", [
      control,
      { kind: "action", label, target: action, execute: submit, icon: "check", primary: true }
    ]);
    pane.addEventListener("close", () => board.options.onControls?.("prompt", []), { once: true });
  } else {
    const element = node(board, multiline ? "textarea" : "input");
    element.value = value;
    element.setAttribute("aria-label", title);
    field.append(element);
    action.append(button(board, label, "check", submit, true));
  }
  pane.onkeydown = (e) => {
    if (e.key === "Escape") return;
    e.stopPropagation();
    if (e.key === "Enter" && e.target === input() && !e.isComposing && (!multiline || e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      submit();
    }
  };
  board.win.requestAnimationFrame(() => {
    const el = input() as HTMLInputElement | null;
    el?.focus();
    el?.select();
  });
}
