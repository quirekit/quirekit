// @vitest-environment happy-dom
import { createApp, h, nextTick } from "vue";
import { afterEach, expect, it } from "vitest";
import Menu from "../menu.vue";

const cleanups: Array<() => void> = [];
afterEach(() => cleanups.splice(0).forEach(cleanup => cleanup()));

it("keeps the disclosure mark on a disabled submenu so it does not read as a label", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp({ render: () => h(Menu, { defaultOpen: true, portalled: false, items: [
    { value: "layers", label: "层级", kind: "submenu", disabled: true, children: [{ value: "front", label: "置于顶层" }] },
    { value: "layout", label: "自动布局", kind: "submenu", children: [{ value: "down", label: "从上到下" }] },
  ] }, { trigger: () => h("button", { type: "button" }, "排列") }) });
  app.mount(host);
  cleanups.push(() => { app.unmount(); host.remove(); });
  await nextTick(); await nextTick();
  const rows = [...host.querySelectorAll<HTMLElement>(".qk-menu__item")];
  const disabled = rows.find(row => row.textContent?.includes("层级"))!;
  expect(disabled.hasAttribute("data-disabled")).toBe(true);
  expect(disabled.querySelector(".qk-menu__disclosure")).not.toBeNull();
  expect(rows.find(row => row.textContent?.includes("自动布局"))!.querySelector(".qk-menu__disclosure")).not.toBeNull();
});
