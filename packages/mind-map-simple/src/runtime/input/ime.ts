import { createQuireImeInputEngine } from "@quirekit/ime";
import type { SimpleInstance } from "../../vendor/types";

/**
 * Shares QuireKit's IME lifecycle while native contenteditable owns text and undo.
 * @param mount - Instance-local native input boundary.
 * @param instance - Renderer owning the live topic editor.
 * @param changed - Composition availability notification.
 * @returns Keyboard guard, current state and listener disposal.
 */
export function bindMindMapIme(mount: HTMLElement, instance: SimpleInstance, changed: () => void) {
  const engine = createQuireImeInputEngine();
  const edit = instance.renderer.textEdit;
  let composing = false;
  /** @param next - Engine composition state. */
  function update(next: boolean): void {
    if (composing !== next) { composing = next; changed(); }
  }
  /** @param event - Candidate native event. @returns Its live text host, if owned by this canvas. */
  function host(event: Event): HTMLElement | null {
    const target = event.target as Element;
    const topic = edit.textEditNode;
    const input = edit.getCurrentEditNode() && topic?.contains(target) ? topic : target.closest<HTMLElement>("input,textarea");
    return input?.matches(":focus") ? input : null;
  }
  /** @param input - Current topic or overlay text field. @returns Its native text. */
  function value(input: HTMLElement): string { return "value" in input ? String(input.value) : input.innerText; }
  /** @param event - Native composition start. */
  function start(event: CompositionEvent): void {
    event.stopPropagation();
    const input = host(event);
    if (input) update(engine.handleCompositionStart({ data: event.data, inputValue: value(input) }).isComposing);
  }
  /** @param event - Native preedit update. */
  function preedit(event: CompositionEvent): void {
    event.stopPropagation();
    const input = host(event);
    if (input) update(engine.handleCompositionUpdate({ data: event.data, inputValue: value(input) }).isComposing);
  }
  /** @param event - Final native composition. */
  function end(event: CompositionEvent): void {
    // The browser already applies text to this visible input. Inserting commitText
    // or clearing it like a hidden input proxy would duplicate or erase content.
    event.stopPropagation();
    const input = host(event);
    if (input) update(engine.handleCompositionEnd({ data: event.data, inputValue: value(input) }).isComposing);
  }
  /** @param event - Native mutation intent used only to track IME ownership. */
  function before(event: InputEvent): void {
    const input = host(event);
    if (!input) return;
    update(engine.handleBeforeInput({ inputType: event.inputType, data: event.data,
      isComposing: event.isComposing, inputValue: value(input) }).isComposing);
  }
  /** @param event - Native input; also recovers browsers missing compositionend. */
  function input(event: Event): void {
    const native = event as InputEvent, input = host(native);
    if (!input) return;
    update(engine.handleInput({ inputType: native.inputType, data: native.data,
      isComposing: native.isComposing, inputValue: value(input) }).isComposing);
  }
  /** Resets only transient engine state when the native input loses focus. */
  function blur(): void { update(engine.handleBlur().isComposing); }
  mount.addEventListener("compositionstart", start, true);
  mount.addEventListener("compositionupdate", preedit, true);
  mount.addEventListener("compositionend", end, true);
  mount.addEventListener("beforeinput", before, true);
  mount.addEventListener("input", input, true);
  mount.addEventListener("blur", blur, true);
  // Hiding the vendor's reusable input may omit blur on some browsers.
  instance.on("hide_text_edit", blur);
  return {
    /** @returns Whether native composition currently owns node editing. */
    isComposing: () => composing,
    /** @param event - Key before structural routing. @returns Whether IME owns it. */
    handleKey(event: KeyboardEvent): boolean {
      if (!host(event)) return event.isComposing || event.keyCode === 229;
      const result = engine.handleKeyDown(event);
      update(result.isComposing);
      if (result.preventDefault) event.preventDefault();
      return result.handledByIme;
    },
    /** Releases native lifecycle listeners without changing node text. */
    dispose(): void {
      mount.removeEventListener("compositionstart", start, true);
      mount.removeEventListener("compositionupdate", preedit, true);
      mount.removeEventListener("compositionend", end, true);
      mount.removeEventListener("beforeinput", before, true);
      mount.removeEventListener("input", input, true);
      mount.removeEventListener("blur", blur, true);
      instance.off("hide_text_edit", blur);
      composing = engine.handleBlur().isComposing;
    },
  };
}
