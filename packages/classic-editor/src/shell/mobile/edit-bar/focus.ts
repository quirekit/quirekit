import type { Editor } from "@quirekit/core";
import type { ClassicEditBarInputGuard } from "../types";

const owners = new WeakMap<Editor, ClassicEditBarInputGuard>();

/** @param editor - Document explicitly chosen as the next typing target by a mobile command. */
export function returnToClassicTyping(editor: Editor): void {
  const guard = owners.get(editor);
  if (guard) guard.returnToTyping(() => editor.mountedView?.focus());
  else editor.mountedView?.focus();
}

/**
 * Keeps an open panel in the keyboard's place. Desktop features return input to the
 * document after a command or a closing popup, which would raise the keyboard and
 * close the panel; while a panel is open only a press in the document or an explicit
 * return to typing may focus the editor.
 *
 * @param editor - Current view owner.
 * @param owner - Document containing the input proxy.
 * @param open - Whether a panel currently replaces the keyboard.
 * @returns Explicit return-to-typing entry.
 */
export function bindClassicEditBarInput(
  editor: Editor, owner: Document,
  open: () => boolean
): ClassicEditBarInputGuard {
  let documentPress = false, returning = false;

  /** @param target - Event target. @returns Whether it lies in the mounted document view. */
  function inView(target: EventTarget | null): boolean {
    return target instanceof Node && editor.mountedView?.dom.contains(target) === true;
  }

  /** @param event - Any press; only one inside the document view may start typing. */
  function press(event: PointerEvent): void {
    documentPress = inView(event.target);
  }

  /** @param event - Focus reaching the editor input; blurring within the event cancels the keyboard. */
  function focus(event: FocusEvent): void {
    const target = event.target;
    if (!open() || documentPress || returning || !(target instanceof HTMLElement) || !inView(target)) return;
    // The view never observes this focus, so its focus state and the keyboard prop stay unchanged.
    event.stopImmediatePropagation();
    target.blur();
  }

  owner.addEventListener("pointerdown", press, true);
  owner.addEventListener("focus", focus, true);
  const guard: ClassicEditBarInputGuard = {
    destroy() {
      if (owners.get(editor) === guard) owners.delete(editor);
      owner.removeEventListener("pointerdown", press, true);
      owner.removeEventListener("focus", focus, true);
    },
    returnToTyping(run) {
      returning = true;
      try { run(); } finally { returning = false; }
    }
  };
  owners.set(editor, guard);
  return guard;
}
