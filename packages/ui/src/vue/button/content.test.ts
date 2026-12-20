// @vitest-environment happy-dom
import { createApp, h, nextTick, ref, type VNode } from "vue";
import { expect, it, vi } from "vitest";
import QuireButton from "./button.vue";

it("keeps preview and caption as direct children of one keyboard action", async () => {
  const container = document.createElement("div");
  const choose = vi.fn();
  const disabled = ref(false);
  /** @returns A preview and an accessible caption. */
  const preview = (): VNode[] => [h("img", { alt: "" }), h("span", "Slide")];
  const app = createApp({ render: () => h(QuireButton, { layout: "content", onClick: choose, disabled: disabled.value }, preview) });
  app.mount(container);
  try {
    const button = container.querySelector("button")!;
    expect(button.type).toBe("button");
    expect(button.classList.contains("qk-button-content")).toBe(true);
    expect(button.firstElementChild?.tagName).toBe("IMG");
    button.click();
    disabled.value = true;
    await nextTick();
    button.click();
    expect(choose).toHaveBeenCalledTimes(1);
  } finally {
    app.unmount();
  }
});
