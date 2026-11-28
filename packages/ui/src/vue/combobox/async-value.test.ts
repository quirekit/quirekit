// @vitest-environment happy-dom
import { createApp, h, nextTick, reactive } from "vue";
import { afterEach, expect, it, vi } from "vitest";
import Combobox from "./combobox.vue";

const cleanups: Array<() => void> = [];
afterEach(() => cleanups.splice(0).reverse().forEach(cleanup => cleanup()));

/** Waits for the public adapter and its underlying input to synchronize. */
async function settle(): Promise<void> {
  await nextTick();
  await new Promise(resolve => setTimeout(resolve, 20));
  await nextTick();
}

it("displays an asynchronously normalized selection from the newly supplied collection", async () => {
  const state = reactive({
    modelValue: "original", readOnly: false,
    items: [{ value: "original", label: "Original" }, { value: "catalog:font", label: "New Font" }]
  });
  const selected = vi.fn(() => { state.readOnly = true; });
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp({ render: () => h(Combobox, {
    ...state, label: "Font", portalled: false, "onUpdate:modelValue": selected
  }) });
  app.mount(host);
  cleanups.push(() => { app.unmount(); host.remove(); });
  await settle();
  const input = host.querySelector<HTMLInputElement>('input[role="combobox"]')!;
  input.focus();
  input.value = "New Font";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  await settle();
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
  await settle();
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  await settle();
  expect(selected).toHaveBeenCalledWith("catalog:font");
  expect(input.hasAttribute("readonly")).toBe(true);

  state.items = [...state.items, { value: "native:5", label: "New Font" }];
  state.modelValue = "native:5";
  await settle();
  state.readOnly = false;
  await settle();
  expect(input.value).toBe("New Font");
  expect(document.activeElement).toBe(input);
});
