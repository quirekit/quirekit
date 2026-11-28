import { watch } from "vue";
import type { ClassicEditorRenderContext } from "../../../types";

/** Focus policy owned by the mounted edit bar. */
export interface ClassicEditBarInputGuard {
  /** Runs an explicit return to typing, which may focus the editor while a panel is open. */
  readonly returnToTyping: (focus: () => void) => void;
}

/**
 * Keeps an open panel in the keyboard's place. Desktop features return input to the
 * document after a command or a closing popup, which would raise the keyboard and
 * close the panel; while a panel is open only a press in the document or an explicit
 * return to typing may focus the editor.
 *
 * @param context - Latest mounted product context.
 * @param open - Whether a panel currently replaces the keyboard.
 * @returns Explicit return-to-typing entry.
 */
export function useClassicEditBarInputGuard(
  context: () => ClassicEditorRenderContext | undefined,
  open: () => boolean
): ClassicEditBarInputGuard {
  let documentPress = false, returning = false;

  /** @param target - Event target. @returns Whether it lies in the mounted document view. */
  function inView(target: EventTarget | null): boolean {
    return target instanceof Node && context()?.editor.mountedView?.dom.contains(target) === true;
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

  watch(() => context()?.root.ownerDocument, (owner, _previous, onCleanup) => {
    if (owner === undefined) return;
    owner.addEventListener("pointerdown", press, true);
    owner.addEventListener("focus", focus, true);
    onCleanup(() => {
      owner.removeEventListener("pointerdown", press, true);
      owner.removeEventListener("focus", focus, true);
    });
  }, { immediate: true });

  return {
    returnToTyping(run) {
      returning = true;
      try { run(); } finally { returning = false; }
    }
  };
}
