// @vitest-environment happy-dom
import { createApp, h, nextTick, ref } from "vue";
import { expect, it, vi } from "vitest";
import ModelSelect from "./model-select.vue";

it("opens straight at the model list when asked to, such as to retry a failed request", async () => {
  const menu = ref<{ open(): void }>();
  const root = document.createElement("div"); document.body.append(root);
  const models = [{ id: "a", label: "Alpha", provider: "P", capabilities: { vision: false } }, { id: "b", label: "Beta", provider: "Q", capabilities: { vision: false } }];
  const app = createApp({ render: () => h(ModelSelect, { ref: menu, models, modelValue: "a", pinned: [], thinkingLevel: undefined, disabled: false, locale: "zh-CN" }) });
  app.mount(root);
  try {
    menu.value!.open();
    await nextTick();
    await vi.waitFor(() => expect(document.body.querySelector('input[type="search"]')).not.toBeNull());
    expect(document.body.textContent).toContain("Beta");
  } finally { app.unmount(); root.remove(); }
});
