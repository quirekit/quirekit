// @vitest-environment happy-dom
import { createApp, h, nextTick } from "vue";
import { afterEach, expect, it } from "vitest";
import EditorUIBlockRail from "./rail.vue";

afterEach(() => { document.body.replaceChildren(); });

/** @param warning - Problem with the block, if any. @returns Mounted rail root. */
async function mount(warning?: string): Promise<HTMLElement> {
  const root = document.createElement("div");
  document.body.append(root);
  createApp({ render: () => h(EditorUIBlockRail, { presentation: { icon: "table", empty: false }, placement: { left: "0px", top: "0px" }, menu: null,
    ...(warning ? { warning } : {}) }) }).mount(root);
  await nextTick();
  return root;
}

it("shows a labelled warning mark before the handle only when the block has a problem", async () => {
  expect((await mount()).querySelector("[data-block-warning]")).toBeNull();
  const root = await mount("表格超过所在栏宽。"), rail = root.querySelector<HTMLElement>("[data-block-rail]")!;
  const mark = rail.querySelector<HTMLElement>("[data-block-warning]")!;
  expect(mark.getAttribute("aria-label")).toBe("表格超过所在栏宽。");
  expect(rail.hasAttribute("warning")).toBe(false);
  // The mark comes before the drag handle, so the handle stays next to the block.
  expect(mark.compareDocumentPosition(rail.querySelector("[data-block-handle]")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
