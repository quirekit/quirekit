// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { registerSubmenuPointer } from "./pointer";

it("keeps a keyboard-opened picker over its ancestor but dismisses on a real exit", () => {
  const host = document.createElement("div");
  document.body.append(host);
  // Each menu is portalled independently. Opening the picker under a stationary mouse
  // produces a leave event on the root even though focus stayed in the menu tree.
  host.innerHTML = `
    <div role="menu"><button id="insert" aria-controls="items">Insert</button></div>
    <div role="menu" id="items" aria-labelledby="insert">
      <button id="table" aria-controls="picker">Table</button>
    </div>
    <div role="menu" id="picker" aria-labelledby="table"><button role="gridcell">2 × 2</button></div>
    <div role="menu" id="other"></div>`;
  const root = host.querySelector<HTMLElement>('[role="menu"]')!;
  const child = { open:true, highlightedValue:null, setHighlightedValue:vi.fn(), setOpen:vi.fn() };
  const registration = registerSubmenuPointer(root.querySelector("button")!, {
    parent: { ...child, highlightedValue:"insert", setOpen:vi.fn() }, child
  });
  try {
    expect(registration).toBeDefined();
    root.dispatchEvent(new PointerEvent("pointerleave", {pointerType:"mouse", relatedTarget:host.querySelector('[role="gridcell"]')}));
    expect(child.setOpen).not.toHaveBeenCalled();
    root.dispatchEvent(new PointerEvent("pointerleave", {pointerType:"mouse", relatedTarget:host.querySelector("#other")}));
    expect(child.setOpen).toHaveBeenCalledExactlyOnceWith(false);
  } finally {
    registration?.dispose();
    host.remove();
  }
});
