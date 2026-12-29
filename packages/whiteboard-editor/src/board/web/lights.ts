import type { Board } from "../session";
import { node } from "../ui/dom";

/**
 * @param board - Workspace. @param closeLabel - What closing keeps. @param pauseLabel - What suspending hides.
 * @param close - Return to a static card. @param pause - Suspend content. @param expand - Toggle enlarged reading.
 * @returns Group with separate hit areas around the three small marks.
 */
export function windowLights(
  board: Board,
  closeLabel: string,
  pauseLabel: string,
  close: () => void,
  pause: () => void,
  expand: () => void
) {
  const group = node(board, "div", "qk-board-lights");
  const t = board.t.bind(board);
  /** @param label - Accessible action. @param mark - Visible on focus, pointer hover and touch. @param action - Window operation. @returns Control with a compact colored mark. */
  function light(label: string, mark: string, action: () => void) {
    const control = node(board, "button");
    control.type = "button";
    control.onclick = action;
    control.title = label;
    control.setAttribute("aria-label", label);
    const dot = node(board, "span", "", mark);
    dot.ariaHidden = "true";
    control.append(dot);
    group.append(control);
    return control;
  }
  light(closeLabel, "×", close);
  const amber = light(pauseLabel, "−", pause);
  const green = light(t("全屏预览", "Full screen preview"), "⤢", expand);
  return {
    group,
    green,
    amber,
    /** @param expanded - Whether the window fills the editing area. */
    update(expanded: boolean): void {
      green.title = expanded ? t("退出全屏", "Exit full screen") : t("全屏预览", "Full screen preview");
      green.setAttribute("aria-label", green.title);
      green.firstChild!.textContent = expanded ? "↙" : "⤢";
    }
  };
}
