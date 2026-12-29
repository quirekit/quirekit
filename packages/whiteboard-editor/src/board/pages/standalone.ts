import type { Board } from "../session";
import { node } from "../ui/dom";
import { standaloneMenu } from "../ui/menu";
import type { WhiteboardPageTask } from "./types";

/** @param board - A direct DOM mount. @param trigger - Page action button. @returns Presenter for hosts without a component tree. */
export function standalonePageTasks(board: Board, trigger: HTMLElement) {
  const menu = standaloneMenu(board);
  let dialog: HTMLDialogElement | undefined;
  /** @param task - Replace the previous operation or close it. */
  return (task?: WhiteboardPageTask): void => {
    dialog?.close();
    dialog?.remove();
    dialog = undefined;
    if (!task || "items" in task) return menu(task, trigger);
    menu();

    const surface = node(board, "dialog", "qk-board-page-dialog");
    dialog = surface;
    surface.setAttribute("aria-label", task.label);
    surface.oncancel = task.close;
    surface.onkeydown = (event) => event.stopPropagation();
    const form = node(board, "form");
    form.append(node(board, "strong", "", task.label));
    const input = node(board, "input");
    if (task.kind === "rename") {
      input.value = task.value;
      input.maxLength = task.limit;
      input.placeholder = task.name;
      input.setAttribute("aria-label", task.prompt);
      input.autofocus = true;
      form.append(input);
    } else {
      form.append(node(board, "span", "", task.prompt));
    }
    const footer = node(board, "footer");
    const cancel = node(board, "button", "qk-board-button", task.cancel);
    cancel.type = "button";
    cancel.onclick = task.close;
    const save = node(board, "button", "qk-board-button", task.confirm);
    save.type = "submit";
    save.dataset.action = task.kind;
    form.onsubmit = (event) => {
      event.preventDefault();
      task.submit(input.value);
    };
    footer.append(cancel, save);
    form.append(footer);
    surface.append(form);
    board.root.append(surface);
    surface.showModal();
    if (task.kind === "rename") input.select();
  };
}
