// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { createMenuFocusReturn } from "./focus-return";

/** @returns A focusable element placed in the document. */
function field(): HTMLTextAreaElement {
  const element = document.createElement("textarea");
  document.body.append(element);
  return element;
}

/** @returns A menu element that takes focus like an open menu. */
function menu(): HTMLDivElement {
  const element = document.createElement("div");
  element.setAttribute("role", "menu");
  element.tabIndex = -1;
  document.body.append(element);
  return element;
}

/** @returns A promise settled after the deferred refocus ran. */
const settle = () => new Promise(resolve => setTimeout(resolve, 5));

afterEach(() => { document.body.replaceChildren(); });

describe("menu focus return", () => {
  it("puts focus back on the element focused before a pointer menu opened", async () => {
    const input = field(), surface = menu(), focus = createMenuFocusReturn();
    input.focus();
    focus.open(document);
    surface.focus();
    surface.remove();
    focus.close();
    await settle();
    expect(document.activeElement).toBe(input);
  });

  it("leaves focus with a dialog an action opened", async () => {
    const input = field(), dialog = field(), focus = createMenuFocusReturn();
    input.focus();
    focus.open(document);
    dialog.focus();
    focus.close();
    await settle();
    expect(document.activeElement).toBe(dialog);
  });
});
