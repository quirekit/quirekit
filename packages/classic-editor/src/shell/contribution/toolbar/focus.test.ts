// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import type { ClassicEditorRenderContext } from "../../../types";
import { captureClassicToolbarEditState, returnClassicToolbarFocus, returnClassicToolbarFocusAfterEdit } from "./focus";

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

/**
 * Builds an instance root holding a toolbar, a task tab, an input surface and a panel.
 * @returns Context whose editor focus moves to the input surface, plus its elements.
 */
function mountInstance() {
  const root = document.createElement("section");
  root.innerHTML = `<div role="tablist"><button data-tab>Home</button></div>
    <div role="toolbar"><button data-action>Bold</button></div>
    <textarea data-input></textarea><aside><input data-panel></aside>`;
  const dialog = document.createElement("div");
  dialog.innerHTML = "<input data-dialog>";
  document.body.append(root, dialog);
  const input = root.querySelector<HTMLTextAreaElement>("[data-input]")!;
  const pm = { doc: {}, selection: { eq: (other: unknown) => other === pm.selection }, storedMarks: null as unknown };
  const focus = vi.fn(() => input.focus());
  const editor = { isDestroyed: false, state: { pm }, view: { focus, hasFocus: () => document.activeElement === input } };
  const context = { root, editor } as unknown as ClassicEditorRenderContext;
  const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
  return { context, focus, pm, find };
}

it("returns typing to the document when focus stayed on the toolbar or a task tab", () => {
  for (const selector of ["[data-action]", "[data-tab]"]) {
    const { context, focus, find } = mountInstance();
    find(selector).focus();
    returnClassicToolbarFocus(context);
    expect(focus).toHaveBeenCalled();
    expect(document.activeElement).toBe(find("[data-input]"));
    document.body.replaceChildren();
  }
});

it("sends focus a closing popup restores to its trigger back to the document", () => {
  vi.useFakeTimers();
  const { context, find } = mountInstance();
  find("[data-input]").focus();
  returnClassicToolbarFocus(context);
  find("[data-action]").focus();
  expect(document.activeElement).toBe(find("[data-input]"));
});

it("sends focus a closing popup restores to its trigger back to the panel the command opened", () => {
  vi.useFakeTimers();
  const { context, find } = mountInstance();
  find("[data-action]").focus();
  returnClassicToolbarFocus(context);
  find("[data-panel]").focus();
  find("[data-action]").focus();
  expect(document.activeElement).toBe(find("[data-panel]"));
});

it("leaves focus that a command handed to a dialog or a panel", () => {
  for (const selector of ["[data-dialog]", "[data-panel]"]) {
    const { context, focus, find } = mountInstance();
    find(selector).focus();
    returnClassicToolbarFocus(context);
    expect(focus).not.toHaveBeenCalled();
    document.body.replaceChildren();
  }
});

it("stops following focus after the settle window", () => {
  vi.useFakeTimers();
  const { context, find } = mountInstance();
  find("[data-input]").focus();
  returnClassicToolbarFocus(context);
  vi.advanceTimersByTime(1100);
  find("[data-action]").focus();
  expect(document.activeElement).toBe(find("[data-action]"));
});

it("stops following focus once the user presses a key", () => {
  vi.useFakeTimers();
  const { context, find } = mountInstance();
  find("[data-input]").focus();
  returnClassicToolbarFocus(context);
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab" }));
  find("[data-action]").focus();
  expect(document.activeElement).toBe(find("[data-action]"));
});

it("keeps toolbar focus when the host selects a different range after a popup command", () => {
  vi.useFakeTimers();
  const { context, find, focus, pm } = mountInstance();
  find("[data-input]").focus();
  returnClassicToolbarFocus(context);
  pm.selection = { eq: () => false };
  const action = find("[data-action]");
  action.focus();
  expect(document.activeElement).toBe(action);
  expect(focus).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});

it("returns focus after a popup only when it changed the document", () => {
  const { context, focus, pm, find } = mountInstance();
  find("[data-action]").focus();
  const opened = captureClassicToolbarEditState(context);
  returnClassicToolbarFocusAfterEdit(context, opened);
  expect(focus).not.toHaveBeenCalled();
  pm.storedMarks = [];
  returnClassicToolbarFocusAfterEdit(context, opened);
  expect(focus).toHaveBeenCalledTimes(1);
});

it("keeps the next explicit pointer action on the toolbar even while the previous popup settles", () => {
  vi.useFakeTimers();
  const { context, focus, find } = mountInstance();
  find("[data-input]").focus();
  returnClassicToolbarFocus(context);
  const field = find("[data-action]");
  field.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  field.focus();
  expect(document.activeElement).toBe(field);
  expect(focus).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});
