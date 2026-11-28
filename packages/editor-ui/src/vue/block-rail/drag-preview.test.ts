// @vitest-environment happy-dom
import { createApp, h, nextTick } from "vue";
import { afterEach, expect, it, vi } from "vitest";
import DragPreview from "./drag-preview.vue";

const cleanups: Array<() => void> = [];
afterEach(() => { cleanups.splice(0).forEach(dispose => dispose()); vi.restoreAllMocks(); document.body.replaceChildren(); });

it("projects the ghost and drop line into an explicit document host", async () => {
  const root = document.createElement("div"), host = document.createElement("div");
  document.body.append(root, host);
  vi.spyOn(host, "getBoundingClientRect").mockReturnValue(new DOMRect(40, -100, 0, 0));
  const app = createApp({ render: () => h(DragPreview, { portalTarget: host, fallback: "Block",
    preview: { x: 140, y: 220, text: "Text", count: 1, line: { x: 90, y: 300, width: 400 } } }) });
  app.mount(root); cleanups.push(() => app.unmount()); await nextTick();
  const ghost = host.querySelector<HTMLElement>("[data-block-ghost]")!, line = host.querySelector<HTMLElement>("[data-block-drop-line]")!;
  expect(ghost.style.position).toBe("absolute");
  expect(ghost.style.left).toBe("100px"); expect(ghost.style.top).toBe("320px");
  expect(line.style.left).toBe("50px"); expect(line.style.top).toBe("400px"); expect(line.style.width).toBe("400px");
});

it("keeps standalone previews at their supplied client point", async () => {
  const root = document.createElement("div"); document.body.append(root);
  const app = createApp({ render: () => h(DragPreview, { fallback: "Block", preview: { x: 140, y: 220, text: "", count: 1 } }) });
  app.mount(root); cleanups.push(() => app.unmount()); await nextTick();
  const ghost = root.querySelector<HTMLElement>("[data-block-ghost]")!;
  expect(ghost.style.position).toBe("fixed");
  expect(ghost.style.left).toBe("140px"); expect(ghost.style.top).toBe("220px");
  expect(root.querySelector("[data-block-drop-line]")).toBeNull();
});
