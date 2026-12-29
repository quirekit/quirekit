// @vitest-environment happy-dom
import { expect, it, onTestFinished } from "vitest";
import { createMsfeEditor } from "../editor/create";

it.each([false, true])("yields initial search focus to a host-chosen field when requested (%s)", async custom => {
  const parent = document.body.appendChild(document.createElement("div"));
  const find = document.createElement("input"), replacement = document.createElement("input");
  find.setAttribute("main-field", "true");
  replacement.name = "replace";
  const editor = createMsfeEditor({
    parent, markdown: "needle", searchPanel({ dom }) {
      dom.append(find, replacement);
      // Portal-based renderers can commit their chosen focus after connecting the DOM.
      if (custom) queueMicrotask(() => replacement.focus());
      return { update() {}, destroy() { dom.replaceChildren(); } };
    },
  });
  onTestFinished(() => { editor.destroy(); parent.remove(); });
  editor.focus();
  document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "f", ctrlKey: true, bubbles: true, cancelable: true }));
  await Promise.resolve();
  expect(document.activeElement).toBe(custom ? replacement : find);
  document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  expect(find.isConnected).toBe(false);
  expect(replacement.isConnected).toBe(false);
});
