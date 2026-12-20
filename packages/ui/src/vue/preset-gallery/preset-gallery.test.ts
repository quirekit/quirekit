// @vitest-environment happy-dom
import { createApp, h, nextTick, reactive } from "vue";
import { expect, it, vi } from "vitest";
import PresetGallery from "./preset-gallery.vue";

// The hidden label carries the semantic recipe class, which the preset maps onto
// the `sr-only` utilities; asserting the raw utility here would pin an internal
// shortcut name that the Listbox owns.
const visuallyHiddenLabelClass = "qk-listbox__visually-hidden";

it("can reserve empty columns while switching between preset groups", async () => {
  const props = reactive({ reserveColumns: false });
  const host = document.createElement("div");
  const app = createApp({ render: () => h(PresetGallery, {
    ...props, label: "图表", items: [{ value: "line", label: "折线图" }], maxColumns: 3
  }) });
  try {
    app.mount(host);
    const gallery = host.querySelector<HTMLElement>(".qk-preset-gallery")!;
    expect(gallery.style.getPropertyValue("--qk-preset-gallery-repeat")).toBe("");
    props.reserveColumns = true;
    await nextTick();
    expect(gallery.style.getPropertyValue("--qk-preset-gallery-repeat")).toBe("auto-fill");
    expect(host.querySelectorAll('[role="option"]')).toHaveLength(1);
  } finally {
    app.unmount();
  }
});

it("can hide the visual label without changing the Gallery's accessible name or selection", async () => {
  const props = reactive({ hideLabel: false });
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp({ render: () => h(PresetGallery, {
    ...props, label: "文本样式", items: [{ value: "plain", label: "正文" }], defaultValue: "plain"
  }) });
  try {
    app.mount(host);
    await nextTick();
    const listbox = host.querySelector('[role="listbox"]')!;
    const label = host.querySelector(".qk-listbox__label")!;
    expect(label.classList.contains(visuallyHiddenLabelClass)).toBe(false);
    expect(listbox.getAttribute("aria-labelledby")).toBe(label.id);
    expect(label.textContent).toBe("文本样式");
    props.hideLabel = true;
    await nextTick();
    expect(host.querySelector('[role="listbox"]')).toBe(listbox);
    expect(label.classList.contains(visuallyHiddenLabelClass)).toBe(true);
    expect(label.hasAttribute("aria-hidden")).toBe(false);
    expect(document.getElementById(listbox.getAttribute("aria-labelledby")!)?.textContent).toBe("文本样式");
    expect(host.querySelector('[role="option"]')?.getAttribute("aria-selected")).toBe("true");
  } finally {
    app.unmount();
    host.remove();
  }
});

it("tracks rendered columns and releases the grid observer on unmount", async () => {
  let resize!: ResizeObserverCallback;
  const disconnect = vi.fn();
  vi.stubGlobal("ResizeObserver", class {
    /** @param callback - Delivery of measured CSS tracks. */
    constructor(callback: ResizeObserverCallback) { resize = callback; }
    observe = vi.fn();
    disconnect = disconnect;
  });
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp({ render: () => h(PresetGallery, {
    label: "Formats", items: [{ value: "a", label: "Alpha" }, { value: "b", label: "Beta" }]
  }) });
  try {
    app.mount(host);
    await nextTick();
    const grid = host.querySelector<HTMLElement>("[role=listbox]")!;
    grid.style.gridTemplateColumns = "120px 120px 0px";
    resize([], {} as ResizeObserver);
    await nextTick();
    expect(grid.style.getPropertyValue("--qk-listbox-columns")).toBe("2");
    grid.style.gridTemplateColumns = "120px";
    resize([], {} as ResizeObserver);
    await nextTick();
    expect(grid.style.getPropertyValue("--qk-listbox-columns")).toBe("1");
  } finally {
    app.unmount();
    host.remove();
    vi.unstubAllGlobals();
  }
  expect(disconnect).toHaveBeenCalled();
});

it("lets draggable action cards start a native drag without selecting them", async () => {
  const dragged = vi.fn(), selected = vi.fn();
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp({ render: () => h(PresetGallery, {
    label: "签章", itemDraggable: true, items: [{ value: "seal", label: "公章" }, { value: "off", label: "停用", disabled: true }],
    onItemDragstart: dragged, onSelect: selected
  }, { actions: () => h("button", { type: "button" }, "更多") }) });
  try {
    app.mount(host);
    await nextTick();
    const [card, disabled] = host.querySelectorAll<HTMLButtonElement>(".qk-preset-gallery__select");
    expect(card!.getAttribute("draggable")).toBe("true");
    expect(disabled!.hasAttribute("draggable")).toBe(false);
    card!.dispatchEvent(new Event("dragstart", { bubbles: true }));
    expect(dragged).toHaveBeenCalledWith(expect.any(Event), "seal");
    expect(selected).not.toHaveBeenCalled();
  } finally {
    app.unmount();
    host.remove();
  }
});
