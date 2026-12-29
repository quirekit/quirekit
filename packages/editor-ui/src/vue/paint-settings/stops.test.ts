// @vitest-environment happy-dom
import { createApp, h, nextTick, reactive } from "vue";
import { expect, it, vi } from "vitest";
import type { DrawingGradient } from "@quirekit/drawing-geometry";
import PaintStops from "./stops.vue";

const gradient: DrawingGradient = { type: "linear", angle: 0, scaled: false, rotateWithShape: true, focus: { left: 0.5, top: 0.5, right: 0.5, bottom: 0.5 },
  stops: [{ position: 0, color: "#FFFFFF", opacity: 1 }, { position: 0.5, color: "#DC2626", opacity: 1 }, { position: 1, color: "#000000", opacity: 1 }] };

it("moves a held stop in place and reports one change when it is let go", async () => {
  const change = vi.fn(), state = reactive({ gradient }), host = document.createElement("div");
  document.body.append(host);
  const app = createApp({ render: () => h(PaintStops, { locale: "en", gradient: state.gradient, onChange: change }) });
  app.mount(host);
  const bar = host.querySelector<HTMLElement>(".qk-paint__bar")!, stop = host.querySelectorAll<HTMLElement>(".qk-paint__stop")[1]!;
  bar.getBoundingClientRect = () => new DOMRect(0, 0, 100, 36);
  stop.setPointerCapture = () => {};
  /** @param type - Pointer event. @param clientX - Position over the bar. */
  const point = async (type: string, clientX: number): Promise<void> => {
    stop.dispatchEvent(new PointerEvent(type, { clientX, bubbles: true }));
    await nextTick();
  };
  await point("pointerdown", 50);
  await point("pointermove", 60);
  await point("pointermove", 70);
  expect(stop.style.left).toBe("70%");
  expect(change).not.toHaveBeenCalled();
  await point("pointerup", 70);
  expect(change.mock.calls).toEqual([[[gradient.stops[0], { ...gradient.stops[1], position: 0.7 }, gradient.stops[2]]]]);
  // A cancelled drag changes nothing.
  await point("pointerdown", 50);
  await point("pointermove", 20);
  await point("pointercancel", 20);
  expect(change).toHaveBeenCalledTimes(1);
  expect(stop.style.left).toBe("50%");
  app.unmount();
  host.remove();
});
