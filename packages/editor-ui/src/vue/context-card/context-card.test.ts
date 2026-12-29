// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { createApp, h, nextTick, ref } from "vue";
import { afterEach, expect, it, vi } from "vitest";
import { provideEditorUIOverlayHost } from "../overlay/context";
import ContextCard from "./context-card.vue";

const cleanups: Array<() => void> = [];
afterEach(() => {
  cleanups.splice(0).reverse().forEach(dispose => dispose());
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

/**
 * Mounts a card with deterministic client geometry and a manually advanced frame queue.
 * @param documentLayer - Whether the product supplies a scrolling overlay.
 * @param delayed - Whether the overlay element arrives after the first render.
 * @returns Card ownership, mutable scroll origin and placement observations.
 */
async function mountCard(documentLayer = true, delayed = false) {
  const root = document.createElement("div"), viewport = document.createElement("div"), layer = document.createElement("div");
  root.append(viewport); viewport.append(layer); document.body.append(root);
  const host = ref<HTMLElement | undefined>(delayed ? undefined : layer), show = ref(true);
  const origin = { left: 40, top: -120 };
  const anchor = vi.fn(() => [{ x: 200, y: 300, width: 80, height: 20 }]);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this === layer) return new DOMRect(origin.left, origin.top, 0, 0);
    if (this === viewport) return new DOMRect(0, 0, 1000, 700);
    return new DOMRect(0, 0, 320, 40);
  });
  const frames = new Map<number, FrameRequestCallback>();
  let serial = 0;
  vi.spyOn(window, "requestAnimationFrame").mockImplementation(callback => { frames.set(++serial, callback); return serial; });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(id => { frames.delete(id); });
  const app = createApp({ setup() {
    if (documentLayer) provideEditorUIOverlayHost({ host, viewport: ref(viewport) });
    return () => h(ContextCard, { show: show.value, root, label: "Link", resolveAnchor: anchor, boundary: () => viewport });
  } });
  const mount = document.createElement("div"); root.append(mount); app.mount(mount);
  cleanups.push(() => app.unmount());
  await nextTick(); await nextTick();
  /** Flushes placement frames and the resulting Vue patch. */
  async function flush(): Promise<void> {
    const pending = [...frames.values()]; frames.clear();
    pending.forEach(callback => callback(0));
    await nextTick();
  }
  await flush();
  return { root, viewport, layer, host, show, origin, anchor, flush, frames,
    card: () => root.querySelector<HTMLElement>(".qk-editor-context-card-surface") };
}

it("reprojects a card when the document overlay arrives after mounting", async () => {
  const style = document.createElement("style");
  style.textContent = readFileSync("src/vue/context-card/context-card.css", "utf8");
  document.head.append(style);
  cleanups.push(() => style.remove());
  const mounted = await mountCard(true, true);
  mounted.host.value = mounted.layer;
  await nextTick(); await nextTick(); await mounted.flush();
  expect(mounted.card()?.parentElement).toBe(mounted.layer);
  expect(getComputedStyle(mounted.card()!).position).toBe("absolute");
  expect(mounted.card()?.style.left).toBe("160px");
  expect(mounted.card()?.style.top).toBe("446px");
});

it("retains document geometry across coalesced scrolling and restores a clipped card", async () => {
  const mounted = await mountCard();
  const reads = mounted.anchor.mock.calls.length;
  mounted.origin.left -= 50; mounted.origin.top -= 100;
  for (let index = 0; index < 8; index++) mounted.viewport.dispatchEvent(new Event("scroll"));
  expect(mounted.frames.size).toBe(1);
  await mounted.flush();
  expect(mounted.anchor).toHaveBeenCalledTimes(reads);
  expect(mounted.card()?.style.top).toBe("446px");
  expect(mounted.card()?.style.left).toBe("160px");

  mounted.origin.top -= 1000;
  mounted.viewport.dispatchEvent(new Event("scroll")); await mounted.flush();
  expect(mounted.card()).toBeNull();
  mounted.origin.top += 1000;
  mounted.viewport.dispatchEvent(new Event("scroll")); await mounted.flush();
  expect(mounted.card()?.parentElement).toBe(mounted.layer);
  expect(mounted.anchor).toHaveBeenCalledTimes(reads);
  mounted.show.value = false;
  await nextTick();
  mounted.viewport.dispatchEvent(new Event("scroll"));
  expect(mounted.frames.size).toBe(0);
});

it("keeps standalone root ownership and refreshes its client anchor on scroll", async () => {
  const mounted = await mountCard(false);
  expect(mounted.card()?.parentElement).toBe(mounted.root);
  expect(mounted.card()?.style.top).toBe("326px");
  mounted.anchor.mockReturnValue([new DOMRect(240, 220, 80, 20)]);
  mounted.viewport.dispatchEvent(new Event("scroll")); await mounted.flush();
  expect(mounted.card()?.style.top).toBe("246px");
  expect(mounted.card()?.style.left).toBe("240px");
});

it("refreshes document geometry on resize and ignores scrolling inside the card", async () => {
  const mounted = await mountCard(), reads = mounted.anchor.mock.calls.length;
  const child = document.createElement("div"); mounted.card()!.append(child);
  child.dispatchEvent(new Event("scroll"));
  expect(mounted.frames.size).toBe(0);
  expect(mounted.anchor).toHaveBeenCalledTimes(reads);
  mounted.anchor.mockReturnValue([{ x: 220, y: 320, width: 80, height: 20 }]);
  window.dispatchEvent(new Event("resize")); await nextTick(); await mounted.flush();
  expect(mounted.anchor).toHaveBeenCalledTimes(reads + 1);
  expect(mounted.card()?.style.left).toBe("180px");
  expect(mounted.card()?.style.top).toBe("466px");
});
