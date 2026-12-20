// @vitest-environment happy-dom
import { createApp, h, nextTick } from "vue";
import { afterEach, describe, expect, it } from "vitest";
import QuireEditable from "./editable.vue";

const cleanups: Array<() => void> = [];
afterEach(() => cleanups.splice(0).forEach(cleanup => cleanup()));

/**
 * Mounts one Editable.
 * @param props - Editable props besides its label and text.
 * @param slots - Optional custom preview and actions.
 * @returns Queries and click actions for the mounted field.
 */
async function mount(props: Record<string, unknown> = {}, slots: Record<string, (state: { edit: () => void }) => unknown> = {}) {
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp({ render: () => h(QuireEditable, { label: "标题", defaultValue: "季度计划", ...props }, slots as never) });
  app.mount(host);
  cleanups.push(() => { app.unmount(); host.remove(); });
  await nextTick();
  const find = (selector: string) => host.querySelector<HTMLElement>(selector);
  return {
    preview: find(".qk-editable__preview")!,
    trigger: () => find('[data-part="edit-trigger"]'),
    /** @param target - Element to click before the state settles. @returns Whether the field is then being edited. */
    async click(target: HTMLElement): Promise<boolean> {
      target.click();
      await nextTick();
      return !find("input")!.hidden;
    }
  };
}

describe("QuireEditable variants", () => {
  it("leaves plain text passive and edits it from the icon", async () => {
    const field = await mount();
    expect(field.preview.hasAttribute("data-interactive")).toBe(false);
    expect(field.preview.getAttribute("tabindex")).toBe("-1");
    expect(field.preview.getAttribute("aria-label")).toBe("季度计划");
    expect(await field.click(field.preview)).toBe(false);
    expect(await field.click(field.trigger()!)).toBe(true);
  });

  it("edits a block from its text", async () => {
    const field = await mount({ variant: "block" });
    expect(field.preview.getAttribute("tabindex")).toBe("0");
    expect(await field.click(field.preview)).toBe(true);
  });

  it("keeps an explicit activation mode in either variant", async () => {
    const plain = await mount({ activationMode: "click" });
    expect(await plain.click(plain.preview)).toBe(true);
    const block = await mount({ variant: "block", activationMode: "none" });
    expect(await block.click(block.preview)).toBe(false);
  });

  it("falls back to the text when plain has no actions", async () => {
    const field = await mount({ controls: false });
    expect(field.trigger()).toBeNull();
    expect(await field.click(field.preview)).toBe(true);
    const locked = await mount({ controls: false, readOnly: true });
    expect(await locked.click(locked.preview)).toBe(false);
  });

  it("starts editing from custom actions beside a custom preview", async () => {
    const field = await mount({}, {
      preview: () => h("strong", "自定义"),
      controls: ({ edit }) => h("button", { id: "rename", onClick: edit }, "重命名")
    });
    expect(field.preview.textContent).toBe("自定义");
    expect(await field.click(field.preview)).toBe(false);
    expect(await field.click(document.getElementById("rename")!)).toBe(true);
  });
});
