// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import type { MsfeEditor } from "@quirekit/msfe-core";
import { focusMdProjection, nextMdView } from "./view";

afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); });

it("limits the view shortcut to the nearest document on its native path", () => {
  const outer = document.createElement("div"), inner = document.createElement("div");
  outer.className = inner.className = "md-editor";
  document.body.append(outer);
  outer.append(inner);
  const accepted: HTMLElement[] = [];
  for (const owner of [outer, inner]) owner.addEventListener("keydown", event => {
    if (nextMdView(event, "document", owner)) accepted.push(owner);
  }, true);
  const mac = /Mac|iPhone|iPad/u.test(navigator.platform);
  const key = { bubbles: true, code: "KeyV", altKey: true, ctrlKey: !mac, metaKey: mac };
  inner.dispatchEvent(new KeyboardEvent("keydown", key));
  expect(accepted).toEqual([inner]);
  outer.dispatchEvent(new KeyboardEvent("keydown", key));
  expect(accepted).toEqual([inner, outer]);
});

/** @returns A retained reader and a deterministic frame after a host control commits the view. */
function projection() {
  const trigger = document.createElement("button"), reader = document.createElement("section");
  const input = document.createElement("textarea");
  document.body.append(trigger, reader, input);
  reader.tabIndex = -1;
  let next: FrameRequestCallback | undefined;
  vi.spyOn(window, "requestAnimationFrame").mockImplementation(callback => { next = callback; return 17; });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(id => { if (id === 17) next = undefined; });
  const scope = { disposed: false };
  const editor = { element: input, documentScope: scope } as unknown as MsfeEditor;
  trigger.focus();
  const cancel = focusMdProjection(editor, reader);
  expect(document.activeElement).toBe(reader);
  return { trigger, reader, input, scope, cancel, frame: () => next?.(0) };
}

it("recovers the focus only if WebKit returned it to the original trigger", () => {
  const { trigger, reader, frame } = projection();
  trigger.focus();
  frame();
  expect(document.activeElement).toBe(reader);
});

it("leaves newly chosen input focused", () => {
  const { input, frame } = projection();
  input.focus();
  frame();
  expect(document.activeElement).toBe(input);
});

it.each(["cancel", "disposed", "removed"])("does not retry for an obsolete view after %s", action => {
  const { trigger, reader, scope, cancel, frame } = projection();
  trigger.focus();
  if (action === "cancel") cancel();
  if (action === "disposed") scope.disposed = true;
  if (action === "removed") reader.remove();
  frame();
  expect(document.activeElement).toBe(trigger);
});
