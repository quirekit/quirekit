// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick, shallowRef } from "vue";
import { expect, it } from "vitest";
import type { QuireKitToolbarEntry } from "../../../components/toolbar/types";
import Toolbar from "../toolbar.vue";
import { entryReadsContext } from "../../../components/toolbar/items/context";

it("knows which entries read the host context", () => {
  expect(entryReadsContext({ value: "cut", label: "Cut" })).toBe(false);
  expect(entryReadsContext({ value: "bold", label: "Bold", kind: "toggle" })).toBe(false);
  expect(entryReadsContext({ value: "size", label: "Size", kind: "custom", renderer: "size" })).toBe(true);
  expect(entryReadsContext({ value: "font", label: "Font", kind: "group", children: [{ value: "cut", label: "Cut" }, { value: "color", label: "Color", kind: "split" }] })).toBe(true);
});

it("patches only the entries that changed or read a changed context", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const draws: string[] = [];
  const Size = defineComponent({
    props: { scope: { type: Object, required: true } },
    setup: props => () => { draws.push("size"); return h("span", { "data-size": String((props.scope as { context: { size: number } }).context.size) }); }
  });
  const cut: QuireKitToolbarEntry = { value: "cut", label: "Cut" };
  const size: QuireKitToolbarEntry = { value: "size", label: "Size", kind: "custom", renderer: "size" };
  const items = shallowRef<QuireKitToolbarEntry[]>([cut, size, { value: "bold", label: "Bold", kind: "toggle", pressed: false }]);
  const context = shallowRef({ size: 12 });
  const renderers = { size: Size };
  const app = createApp({ render: () => h(Toolbar, { label: "Format", items: items.value, context: context.value, renderers }) });
  try {
    app.mount(host);
    await nextTick();
    draws.length = 0;
    // Only the toggle is a new entry: the custom control is not drawn again.
    items.value = [cut, size, { value: "bold", label: "Bold", kind: "toggle", pressed: true }];
    await nextTick();
    expect(host.querySelector("[aria-pressed]")?.getAttribute("aria-pressed")).toBe("true");
    expect(draws).toEqual([]);
    // A new context reaches the custom control, which reads it.
    context.value = { size: 14 };
    await nextTick();
    expect(draws).toEqual(["size"]);
    expect(host.querySelector("[data-size]")?.getAttribute("data-size")).toBe("14");
    // Entries rebuilt by the host are drawn again, as before.
    items.value = [{ ...cut, disabled: true }, { ...size }, items.value[2]!];
    await nextTick();
    expect(draws).toEqual(["size", "size"]);
    expect(host.querySelector("button")?.getAttribute("aria-disabled") ?? String(host.querySelector("button")?.disabled)).toMatch(/true/u);
  } finally { app.unmount(); host.remove(); }
});
