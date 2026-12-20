// @vitest-environment happy-dom
import { createApp, h, nextTick, ref } from "vue";
import { expect, it, onTestFinished, vi } from "vitest";
import ModelSelect from "./model-select.vue";

/** @returns A picker opened directly from a retry action, with its search and host selection spy. */
async function openModels() {
  const menu = ref<{ open(): void }>();
  const select = vi.fn();
  const root = document.createElement("div"); document.body.append(root);
  const models = [{ id: "a", label: "Alpha", provider: "P", capabilities: { vision: false } }, { id: "b", label: "Beta", provider: "Q", capabilities: { vision: false } }];
  const app = createApp({ render: () => h(ModelSelect, {
    ref: menu, models, modelValue: "a", pinned: [], thinkingLevel: undefined, disabled: false,
    locale: "zh-CN", "onUpdate:modelValue": select
  }) });
  app.mount(root);
  onTestFinished(() => { app.unmount(); root.remove(); });
  menu.value!.open();
  await nextTick();
  await vi.waitFor(() => expect(document.body.querySelector('input[type="search"]')).not.toBeNull());
  const input = document.body.querySelector<HTMLInputElement>('input[type="search"]')!;
  // The popover's automatic focus runs after the search has mounted.
  await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
  await vi.waitFor(() => expect(document.activeElement === input).toBe(true));
  return { input, select };
}

it("backs out of search before dismissing the model settings", async () => {
  const { input, select } = await openModels();
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  await vi.waitFor(() => expect(document.activeElement?.getAttribute("aria-label")).toBe("模型"));
  expect(document.body.contains(input)).toBe(false);
  document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  await vi.waitFor(() => expect(document.activeElement?.hasAttribute("data-ai-model-trigger")).toBe(true));
  expect(select).not.toHaveBeenCalled();
});

it("keeps search focus and leaves candidate selection to the IME", async () => {
  const { input, select } = await openModels();
  /** @returns Text announced by the search input for the current model. */
  const active = () => document.getElementById(input.getAttribute("aria-activedescendant") ?? "")?.textContent;
  expect(active()).toContain("Alpha");
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
  await nextTick();
  expect(active()).toContain("Beta");
  expect(document.activeElement === input).toBe(true);

  input.dispatchEvent(new CompositionEvent("compositionstart"));
  input.value = "be";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  await nextTick();
  expect(document.getElementById(input.getAttribute("aria-controls")!)?.textContent).toContain("Alpha");
  // Some browsers clear isComposing on the key that accepts a candidate.
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  expect(select).not.toHaveBeenCalled();
  input.dispatchEvent(new CompositionEvent("compositionend"));
  await nextTick();
  expect(document.getElementById(input.getAttribute("aria-controls")!)?.textContent).not.toContain("Alpha");
  expect(active()).toContain("Beta");
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  expect(select).toHaveBeenCalledExactlyOnceWith("b");
});
