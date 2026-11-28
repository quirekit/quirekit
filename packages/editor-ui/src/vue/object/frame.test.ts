// @vitest-environment happy-dom
import { createApp, h, nextTick } from "vue";
import { afterEach, expect, it } from "vitest";
import type { DrawingFrame } from "@quirekit/drawing-geometry";
import EditorUIObjectFrame from "./frame.vue";

const cleanups: Array<() => void> = [];
afterEach(() => { cleanups.splice(0).reverse().forEach(dispose => dispose()); document.body.replaceChildren(); });

/**
 * Mounts a frame and drags its south-east handle by a horizontal-only distance.
 * @param props - Extra frame options. @param shift - Whether Shift is held. @returns The committed frame, if any.
 */
async function dragCorner(props: Record<string, unknown>, shift = false): Promise<DrawingFrame | undefined> {
  const viewport = document.createElement("div"), root = document.createElement("div");
  document.body.append(viewport, root);
  let committed: DrawingFrame | undefined;
  const app = createApp({ render: () => h(EditorUIObjectFrame, { frame: { rect: { x: 100, y: 100, width: 200, height: 100 }, rotation: 0 }, identity: "image",
    maximumWidth: 800, viewport, onResize: (frame: DrawingFrame) => { committed = frame; }, ...props }) });
  app.mount(root);
  cleanups.push(() => { app.unmount(); viewport.remove(); root.remove(); });
  await nextTick();
  const handle = root.querySelector<HTMLElement>('[data-resize-handle="south-east"]')!;
  handle.setPointerCapture = () => {}; handle.hasPointerCapture = () => false; handle.releasePointerCapture = () => {};
  const pointer = (type: string, x: number) => new PointerEvent(type, { pointerId: 1, button: 0, clientX: x, clientY: 200, shiftKey: shift, bubbles: true });
  handle.dispatchEvent(pointer("pointerdown", 300));
  handle.dispatchEvent(pointer("pointermove", 400));
  handle.dispatchEvent(pointer("pointerup", 400));
  return committed;
}

it("keeps the aspect ratio when the host does not say otherwise", async () => {
  const frame = await dragCorner({});
  expect(frame?.rect.width).toBe(300);
  expect(frame?.rect.height).toBe(150);
});

it("resizes freely when unlocked, and Shift inverts either setting", async () => {
  expect((await dragCorner({ lockAspectRatio: false }))?.rect).toMatchObject({ width: 300, height: 100 });
  expect((await dragCorner({}, true))?.rect).toMatchObject({ width: 300, height: 100 });
  expect((await dragCorner({ lockAspectRatio: false }, true))?.rect).toMatchObject({ width: 300, height: 150 });
});

it("shows the rotation handle only when asked", async () => {
  await dragCorner({});
  expect(document.querySelector("[data-rotate-handle]")).toBeNull();
});
