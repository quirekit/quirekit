// @vitest-environment happy-dom
import { afterEach, expect, it } from "vitest";
import { focusFieldSurface } from "./surface";

afterEach(() => document.body.replaceChildren());

/** @returns A mounted frame with a mark, a text field and an embedded action. */
function field() {
  document.body.innerHTML = '<span id="frame"><i></i><input><button type="button"></button></span>';
  const frame = document.querySelector<HTMLElement>("#frame")!;
  frame.addEventListener("mousedown", event => focusFieldSurface(event));
  return { frame, mark: frame.querySelector("i")!, input: frame.querySelector("input")!, action: frame.querySelector("button")! };
}

it("moves the caret into the field when its padding or mark is pressed", () => {
  const { frame, mark, input } = field();
  for (const target of [frame, mark]) {
    input.blur();
    const press = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    target.dispatchEvent(press);
    expect(document.activeElement).toBe(input);
    expect(press.defaultPrevented).toBe(true);
  }
});

it("leaves embedded actions, other buttons and disabled fields alone", () => {
  const { frame, input, action } = field();
  action.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
  frame.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 2 }));
  input.disabled = true;
  frame.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
  expect(document.activeElement).not.toBe(input);
});
