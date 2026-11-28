// @vitest-environment happy-dom
import { effectScope, ref } from "vue";
import { afterEach, expect, it } from "vitest";
import type { ClassicEditorRenderContext } from "../../../types";
import { useClassicEditBarInputGuard } from "./input-guard";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  document.body.replaceChildren();
});

/**
 * Mounts a document view with its input beside an edit-bar button.
 *
 * @returns Elements, the panel switch, the guard, and the focus events the view received.
 */
function setup() {
  const view = document.createElement("div"), input = document.createElement("textarea"), button = document.createElement("button");
  view.append(input);
  document.body.append(view, button);
  const viewFocus: string[] = [];
  input.addEventListener("focus", () => viewFocus.push("focus"));
  const context = { editor: { mountedView: { dom: view } }, root: view } as unknown as ClassicEditorRenderContext;
  const open = ref(true), scope = effectScope();
  const guard = scope.run(() => useClassicEditBarInputGuard(() => context, () => open.value))!;
  cleanups.push(() => scope.stop());
  return { view, input, button, open, guard, viewFocus };
}

it("keeps editor focus restored by a panel command away while the panel is open", () => {
  const { input, button, viewFocus } = setup();
  button.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  input.focus();
  expect(document.activeElement).not.toBe(input);
  expect(viewFocus).toEqual([]);
});

it("lets a press in the document, an explicit return, or a closed panel focus the editor", () => {
  const { view, input, button, open, guard } = setup();
  view.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  input.focus();
  expect(document.activeElement).toBe(input);

  input.blur();
  button.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  guard.returnToTyping(() => input.focus());
  expect(document.activeElement).toBe(input);

  input.blur();
  open.value = false;
  input.focus();
  expect(document.activeElement).toBe(input);
});
