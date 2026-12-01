// @vitest-environment happy-dom
import { createApp, h, nextTick } from "vue";
import { afterEach, describe, expect, it } from "vitest";
import DialogRoot from "./root.vue";
import DialogContent from "./content.vue";

const cleanups: Array<() => void> = [];
afterEach(() => cleanups.splice(0).reverse().forEach(cleanup => cleanup()));

/**
 * Mounts an open dialog and returns its content surface.
 * @param props - Content size props under test.
 * @returns The rendered content element.
 */
async function render(props: Record<string, unknown>): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp({
    render: () => h(DialogRoot, { open: true, modal: false, trapFocus: false, preventScroll: false, restoreFocus: false },
      () => h(DialogContent, { title: "Dialog", ...props }, () => "Body"))
  });
  app.mount(host);
  cleanups.push(() => { app.unmount(); host.remove(); });
  await nextTick();
  return document.querySelector<HTMLElement>(".qk-dialog__content")!;
}

describe("dialog size", () => {
  it("defaults to the fixed medium preset", async () => {
    const content = await render({});
    expect(content.classList.contains("qk-dialog__content--medium")).toBe(true);
    expect(content.classList.contains("qk-dialog__content--auto-height")).toBe(false);
    expect(content.style.getPropertyValue("--qk-dialog-width")).toBe("");
  });

  it("overrides preset dimensions with custom lengths", async () => {
    const content = await render({ size: "small", width: 560, height: "70vh" });
    expect(content.classList.contains("qk-dialog__content--small")).toBe(true);
    expect(content.style.getPropertyValue("--qk-dialog-width")).toBe("560px");
    expect(content.style.getPropertyValue("--qk-dialog-height")).toBe("70vh");
  });

  it("lets a preset keep its width while the height follows the content", async () => {
    const content = await render({ size: "mini", height: "auto" });
    expect(content.classList.contains("qk-dialog__content--mini")).toBe(true);
    expect(content.classList.contains("qk-dialog__content--auto-height")).toBe(true);
    expect(content.style.getPropertyValue("--qk-dialog-height")).toBe("");
  });

  it("sizes auto dialogs by their content unless a dimension is given", async () => {
    const free = await render({ size: "auto" });
    expect(free.classList.contains("qk-dialog__content--auto-width")).toBe(true);
    expect(free.classList.contains("qk-dialog__content--auto-height")).toBe(true);
    cleanups.splice(0).reverse().forEach(cleanup => cleanup());

    const wide = await render({ size: "auto", width: 520 });
    expect(wide.classList.contains("qk-dialog__content--auto-width")).toBe(false);
    expect(wide.classList.contains("qk-dialog__content--auto-height")).toBe(true);
    expect(wide.style.getPropertyValue("--qk-dialog-width")).toBe("520px");
  });
});
