import { createQuireImeInputEngine } from "@quirekit/ime";
import type { Board } from "../../session";

/**
 * The browser owns the live text, native undo and candidate selection. Use the
 * shared engine for composition ownership only, never replay its commit text.
 * @param board - Workspace guarding snapshots and shortcuts.
 * @param input - Single edit's native host.
 * @param sync - Update the transient scene from the browser value.
 * @returns Key guard and explicit release on blur.
 */
export function bindTextIme(board: Board, input: HTMLTextAreaElement, sync: (notify: boolean) => void) {
  const engine = createQuireImeInputEngine();
  /** @param active - Candidate session reported by the shared engine. */
  function update(active: boolean): void {
    if (active === board.composing) return;
    board.composing = active;
    board.state();
  }
  // Some visible text hosts send an ordinary insertText before compositionend.
  // Keep the explicit native session authoritative through that last mutation.
  let explicit = false;
  input.addEventListener("compositionstart", event => {
    explicit = true;
    update(engine.handleCompositionStart({ data: event.data, inputValue: input.value }).isComposing);
  });
  input.addEventListener("compositionupdate", event => update(engine.handleCompositionUpdate({ data: event.data, inputValue: input.value }).isComposing));
  input.addEventListener("compositionend", event => {
    explicit = false;
    update(engine.handleCompositionEnd({ data: event.data, inputValue: input.value }).isComposing);
    sync(true);
  });
  input.onbeforeinput = event => {
    const { inputType, data, isComposing } = event;
    update(engine.handleBeforeInput({ inputType, data, isComposing, inputValue: input.value }).isComposing);
  };
  input.oninput = event => {
    const { inputType, data, isComposing } = event as InputEvent;
    update(engine.handleInput({ inputType, data, isComposing: explicit || isComposing, inputValue: input.value }).isComposing);
    sync(true);
  };
  return {
    /** @param event - Key before canvas shortcut dispatch. @returns Whether the IME consumed this key. */
    owns(event: KeyboardEvent): boolean {
      const result = engine.handleKeyDown(event);
      update(result.isComposing);
      if (result.preventDefault) event.preventDefault();
      return result.handledByIme;
    },
    /** Clear transient ownership before the final history entry. */
    blur(): void {
      board.composing = engine.handleBlur().isComposing;
    }
  };
}
