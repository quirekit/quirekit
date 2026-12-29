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
  const app = createApp({ render: () => h(DragPreview, { fallback: "Block", english:true, preview: { x: 140, y: 220, text: "", count: 2, refusal: "cross-scope" } }) });
  app.mount(root); cleanups.push(() => app.unmount()); await nextTick();
  const ghost = root.querySelector<HTMLElement>("[data-block-ghost]")!;
  expect(ghost.querySelector("svg")).not.toBeNull();
  expect(ghost.querySelector(".qk-block-ghost__text:not([aria-hidden])")?.textContent).toBe("Block");
  expect(ghost.querySelector(".qk-block-ghost__count:not([aria-hidden])")?.textContent).toBe("2");
  expect(ghost.querySelector("[role=status]")?.textContent).toBe("Blocks move only within their own cell, text box or header");
  expect(ghost.style.position).toBe("fixed");
  expect(ghost.style.left).toBe("140px"); expect(ghost.style.top).toBe("220px");
  expect(root.querySelector("[data-block-drop-line]")).toBeNull();
});

it("says why the blocks cannot go where the pointer is", async () => {
  const root = document.createElement("div"); document.body.append(root);
  const app = createApp({ render: () => h(DragPreview, { fallback: "块", preview: { x: 0, y: 0, text: "正文", count: 1, refusal: "cross-scope" } }) });
  app.mount(root); cleanups.push(() => app.unmount()); await nextTick();
  expect(root.querySelector("[data-block-ghost]")!.hasAttribute("data-block-refused")).toBe(true);
  expect(root.querySelector("[role=status]")!.textContent).toBe("只能在所在的表格单元格、文本框或页眉页脚里移动");
});
