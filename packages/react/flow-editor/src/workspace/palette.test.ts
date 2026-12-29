// @vitest-environment happy-dom
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { FlowchartPalettePress } from "@quirekit/flowchart-x6";
import { Palette } from "./palette";

it("captures a shape press on its button so releasing without dragging can still click once", () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host), choose = vi.fn();
  const drag = vi.fn((_shape: string, event: FlowchartPalettePress) => event.currentTarget);
  try {
    flushSync(() => root.render(createElement(Palette, { locale: "en", disabled: false, choose, drag })));
    const path = host.querySelector(".qk-flow-editor__shape path")!, button = path.closest("button")!;
    path.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, isPrimary: true }));
    expect(drag).toHaveReturnedWith(button);
    button.click();
    expect(choose).toHaveBeenCalledExactlyOnceWith("process");
    root.unmount();
    path.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    expect(drag).toHaveBeenCalledTimes(1);
  } finally { host.remove(); }
});
