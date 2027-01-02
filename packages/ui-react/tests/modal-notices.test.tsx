// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  createQuireKitToaster, QuireDialogContent, QuireDialogRoot, QuireDrawerContent, QuireDrawerRoot,
  QuirePopoverContent, QuirePopoverRoot, QuirePopoverTrigger, QuireToaster
} from "../src";

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
});
afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const surfaces = {
  dialog: <QuireDialogRoot defaultOpen preventScroll={false}><QuireDialogContent title="Document"><button id="save">Save</button></QuireDialogContent></QuireDialogRoot>,
  drawer: <QuireDrawerRoot defaultOpen preventScroll={false}><QuireDrawerContent title="Document"><button id="save">Save</button></QuireDrawerContent></QuireDrawerRoot>,
  popover: <QuirePopoverRoot defaultOpen modal><QuirePopoverTrigger>Options</QuirePopoverTrigger><QuirePopoverContent><button id="save">Save</button></QuirePopoverContent></QuirePopoverRoot>
};

for (const [family, surface] of Object.entries(surfaces)) test(`keeps every toaster reachable while a ${family} is open`, async () => {
  const toasters = [createQuireKitToaster({ placement: "bottom" }), createQuireKitToaster({ placement: "bottom" })];
  await act(() => root.render(<main>
    <button id="page">Page</button>{surface}
    {toasters.map((toaster, index) => <section key={index}><QuireToaster toaster={toaster} /></section>)}
  </main>));
  await act(async () => { toasters[1]!.create({ title: "Removed", action: { label: "Undo", onClick: () => undefined } }); });
  await vi.waitFor(() => expect(container.querySelector("#page")!.closest('[aria-hidden="true"]')).not.toBeNull());
  for (const region of container.querySelectorAll('[data-scope="toast"][data-part="group"]')) expect(region.closest('[aria-hidden="true"]')).toBeNull();
  const action = [...container.querySelectorAll("button")].find(button => button.textContent?.trim() === "Undo")!;
  const notice = action.closest<HTMLElement>('[data-part="root"]')!;
  const save = document.querySelector<HTMLElement>("#save")!;
  await vi.waitFor(() => expect(save.closest('[data-part="content"]')!.contains(document.activeElement)).toBe(true));
  await act(async () => { save.focus(); });
  await act(async () => { save.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true })); });
  expect(document.activeElement).toBe(notice);
  await act(async () => { action.focus(); });
  await act(async () => { action.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true })); });
  expect(document.activeElement).toBe(family === "popover" ? save : document.querySelector('.qk-panel-close[data-part="close-trigger"]'));
});
