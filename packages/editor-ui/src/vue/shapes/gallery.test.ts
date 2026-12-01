// @vitest-environment happy-dom
import { createApp, h, nextTick } from "vue";
import { describe, expect, it } from "vitest";
import ShapeGallery from "./gallery.vue";

/** @returns A mounted gallery of three shapes of one group and the highlights it reported. */
async function mount() {
  const highlights: (string | null)[] = [];
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp({ render: () => h(ShapeGallery, { label: "更改形状", presets: ["ellipse", "triangle", "rtTriangle"], onHighlight: (preset: string | null) => highlights.push(preset) }) });
  app.mount(host);
  await nextTick();
  return { host, app, highlights, options: [...host.querySelectorAll<HTMLElement>('[role="option"]')] };
}

describe("shape gallery highlight", () => {
  it("reports the shape under the pointer, and nothing once the pointer leaves", async () => {
    const { host, app, highlights, options } = await mount();
    try {
      options[1]!.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }));
      await nextTick();
      expect(highlights.at(-1)).toBe("triangle");
      host.querySelector("section")!.dispatchEvent(new PointerEvent("pointerleave"));
      expect(highlights.at(-1)).toBeNull();
    } finally {
      app.unmount();
      host.remove();
    }
  });

  it("reports the shape the keyboard moves to, and nothing once the gallery closes", async () => {
    const { host, app, highlights } = await mount();
    try {
      const listbox = host.querySelector<HTMLElement>('[role="listbox"]')!;
      listbox.focus();
      // Without layout the grid has one column, so the next shape is down.
      for (const key of ["Home", "ArrowDown"]) {
        listbox.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
        await nextTick();
      }
      expect(highlights.at(-1)).toBe("triangle");
      app.unmount();
      expect(highlights.at(-1)).toBeNull();
    } finally {
      host.remove();
    }
  });
});
