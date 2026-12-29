// @vitest-environment happy-dom
import { StrictMode, act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { QuireContextMenu } from "../src/menu";

test("short touches leave commands closed and a long press still opens at the original target", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  document.body.append(host);
  const app = createRoot(host);
  try {
    await act(() => app.render(<StrictMode>
      <QuireContextMenu label="Actions" trigger={<span>Topic</span>} items={[{ label: "Open", value: "open" }]}/>
    </StrictMode>));
    const target = host.querySelector<HTMLElement>('[data-part="context-trigger"]')!;
    const child = target.querySelector("span")!;
    /** @param type - Touch phase. */
    function send(type: string): void {
      child.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: "touch", pointerId: 1, isPrimary: true, button: 0 }));
    }
    await act(async () => {
      send("pointerdown");
      send("pointerup");
      await new Promise(resolve => setTimeout(resolve, 760));
    });
    expect(target.getAttribute("aria-expanded")).toBe("false");
    await act(async () => {
      send("pointerdown");
      await new Promise(resolve => setTimeout(resolve, 760));
      send("pointerup");
    });
    expect(target.getAttribute("aria-expanded")).toBe("true");
  } finally {
    await act(() => app.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
