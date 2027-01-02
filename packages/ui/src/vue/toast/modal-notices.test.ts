// @vitest-environment happy-dom
import { createApp, h, nextTick, reactive } from "vue";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import DialogRoot from "../dialog/root.vue";
import DialogContent from "../dialog/content.vue";
import DrawerRoot from "../drawer/root.vue";
import DrawerContent from "../drawer/content.vue";
import QuireToaster from "./toaster.vue";
import { createQuireKitToaster } from "./create-toaster";

const cleanup: Array<() => void> = [];
beforeEach(() => { vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList); });
afterEach(() => { cleanup.splice(0).forEach(dispose => dispose()); vi.restoreAllMocks(); });

/** @param shiftKey - Direction. @returns Whether the page kept the browser's own Tab movement. */
function tab(shiftKey = false): boolean {
  return document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey, bubbles: true, cancelable: true }));
}

/** @param element - Any page element. @returns Whether assistive technology skips it. */
function hidden(element: Element): boolean {
  return element.closest('[aria-hidden="true"]') !== null;
}

for (const family of ["dialog", "drawer"] as const) it(`keeps every toaster reachable while a ${family} is open`, async () => {
  const state = reactive({ open: false });
  // Two products on one page may use the same placement.
  const toasters = [createQuireKitToaster({ placement: "bottom" }), createQuireKitToaster({ placement: "bottom" })];
  const undo = vi.fn();
  const host = document.body.appendChild(document.createElement("div"));
  const app = createApp({ render: () => h("main", [
    h("button", { id: "page" }, "Page"),
    h("button", { id: "help", role: "region" }, "Help"),
    h(family === "dialog" ? DialogRoot : DrawerRoot, {
      open: state.open, preventScroll: false,
      ...(family === "dialog" ? { persistentElements: [() => host.querySelector("#help")] } : {})
    }, () => h(family === "dialog" ? DialogContent : DrawerContent, { title: "Document" }, () => h("button", { id: "save" }, "Save"))),
    ...toasters.map(toaster => h("section", [h(QuireToaster, { toaster })]))
  ]) });
  app.mount(host);
  cleanup.push(() => { app.unmount(); host.remove(); });
  toasters[1]!.create({ title: "Removed", action: { label: "Undo", onClick: undo } });
  state.open = true;
  await vi.waitFor(() => expect(hidden(host.querySelector("#page")!)).toBe(true));
  const action = [...host.querySelectorAll("button")].find(button => button.textContent?.trim() === "Undo")!;
  for (const region of host.querySelectorAll('[data-scope="toast"][data-part="group"]')) expect(hidden(region)).toBe(false);
  expect(hidden(host.querySelector("#help")!)).toBe(family === "drawer");

  const save = document.querySelector<HTMLElement>("#save")!;
  const close = document.querySelector<HTMLElement>('[data-part="close-trigger"]')!;
  await vi.waitFor(() => expect(document.activeElement).not.toBe(document.body));
  save.focus();
  expect(tab()).toBe(false);
  const notice = action.closest('[data-part="root"]')!;
  expect(document.activeElement).toBe(notice);
  close.focus();
  tab(true);
  expect(document.activeElement).toBe(family === "dialog" ? host.querySelector("#help") : action);
  tab();
  expect(document.activeElement).toBe(close);

  action.focus();
  expect(document.activeElement).toBe(action);
  action.click();
  expect(undo).toHaveBeenCalledOnce();
  await nextTick();
  expect(state.open).toBe(true);
  state.open = false;
  await vi.waitFor(() => expect(hidden(host.querySelector("#page")!)).toBe(false));
});
