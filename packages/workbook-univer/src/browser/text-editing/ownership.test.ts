// @vitest-environment happy-dom
import { expect, it } from "vitest";
import { bindGridFocusOwnership } from "./ownership";

it("protects editor panels during asynchronous grid layout and returns focus ownership on pointer or keyboard entry", () => {
  const parent = document.createElement("section");
  const input = document.createElement("input");
  const panel = document.createElement("textarea");
  parent.append(input);
  document.body.append(parent, panel);
  const writes: boolean[] = [];
  try {
    panel.focus();
    const dispose = bindGridFocusOwnership(parent, value => writes.push(value));
    expect(writes).toEqual([true]);
    panel.dispatchEvent(new PointerEvent("pointerdown", {bubbles:true}));
    expect(writes).toEqual([true]);
    input.dispatchEvent(new PointerEvent("pointerdown", {bubbles:true}));
    expect(writes).toEqual([true, false]);
    input.focus();
    panel.focus();
    input.focus();
    expect(writes).toEqual([true, false, true, false]);
    dispose();
    panel.focus();
    expect(writes.at(-1)).toBe(false);
  } finally {
    parent.remove();
    panel.remove();
  }
});
