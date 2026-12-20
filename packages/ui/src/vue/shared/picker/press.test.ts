// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick, type Component } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import QuireLocaleProvider from "../../locale-provider/locale-provider.vue";
import QuireDateInput from "../../date-input/date-input.vue";
import QuireDatePicker from "../../date-picker/date-picker.vue";
import QuireDateRangePicker from "../../date-range-picker/date-range-picker.vue";
import QuireDateTimePicker from "../../date-time-picker/date-time-picker.vue";
import QuireDateTimeRangePicker from "../../date-time-range-picker/date-time-range-picker.vue";
import QuireTimePicker from "../../time-picker/time-picker.vue";
import QuireTimeRangePicker from "../../time-range-picker/time-range-picker.vue";

const cleanups: Array<() => void> = [];
beforeEach(() => { document.body.innerHTML = ""; });
afterEach(() => cleanups.splice(0).forEach(cleanup => cleanup()));

/** Waits for rendering, portals and the popup machine. */
async function settle(): Promise<void> { await nextTick(); await new Promise(resolve => setTimeout(resolve, 30)); await nextTick(); }
/**
 * Mounts one desktop picker inside a form.
 * @param component - Picker under test.
 * @param props - Picker properties and listeners.
 * @param slots - Optional picker slots.
 * @returns The owning native form.
 */
async function mount(component: Component, props: Record<string, unknown>, slots: Record<string, () => unknown> = {}): Promise<HTMLFormElement> {
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp(defineComponent(() => () => h(QuireLocaleProvider, { locale: "en" }, () => h("form", [h(component, { presentation: "desktop", ...props }, slots)]))));
  app.mount(host);
  cleanups.push(() => { app.unmount(); host.remove(); });
  await settle();
  return host.querySelector("form")!;
}
/** @param target - Element pressed by a pointer or keyboard click. */
async function press(target: Element | null | undefined): Promise<void> { (target as HTMLElement).click(); await settle(); }
/** @returns Whether a desktop picker panel is open. */
function open(): boolean { return document.querySelector('[data-scope="popover"][data-part="content"][data-state="open"]') !== null; }
/** @param iso - Calendar day. @returns Its selectable cell. */
function day(iso: string): HTMLElement | null { return document.querySelector(`.qk-calendar__day[data-value="${iso}"]`); }
/** @param form - Owning form. @returns Sides marked as being edited. */
function marked(form: HTMLElement): string[] { return [...form.querySelectorAll<HTMLElement>("[data-active-endpoint] [data-picker-value]")].map(value => value.dataset["endpoint"]!); }

describe("fields that open instead of accepting typing", () => {
  it.each([
    ["date", QuireDatePicker], ["date-time", QuireDateTimePicker], ["time", QuireTimePicker],
    ["date range", QuireDateRangePicker], ["date-time range", QuireDateTimeRangePicker], ["time range", QuireTimeRangePicker]
  ] as const)("%s opens from its value, padding and mark, and closes on the next press", async (_, component) => {
    const form = await mount(component, { label: "Field" });
    expect(form.querySelector('[role="spinbutton"]')).toBeNull();
    for (const selector of ["[data-picker-value]", ".qk-date-input__control, .qk-time-input__control", ".qk-picker__icon"]) {
      await press(form.querySelector(selector)); expect(open()).toBe(true);
      await press(form.querySelector(selector)); expect(open()).toBe(false);
    }
  });
  it("opens with Down Arrow but not by focus, and blocks read-only and disabled fields", async () => {
    const form = await mount(QuireDatePicker, { label: "Due", defaultValue: "2026-09-07" });
    const value = form.querySelector<HTMLElement>("[data-picker-value]")!;
    value.focus(); await settle(); expect(open()).toBe(false);
    value.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true })); await settle();
    expect(open()).toBe(true);
    expect(document.getElementById(value.getAttribute("aria-controls")!)).not.toBeNull();
    for (const state of [{ readOnly: true }, { disabled: true }]) {
      const blocked = await mount(QuireDateRangePicker, { label: "Stay", ...state });
      await press(blocked.querySelector("[data-picker-value]"));
      expect(blocked.querySelector('[aria-expanded="true"]')).toBeNull();
    }
  });
  it("clears without opening and submits the empty value", async () => {
    const form = await mount(QuireDatePicker, { label: "Due", name: "due", defaultValue: "2026-09-07" });
    expect(new FormData(form).get("due")).toBe("2026-09-07");
    await press(form.querySelector('[aria-label="Clear date"]'));
    expect(open()).toBe(false);
    expect(new FormData(form).get("due")).toBe("");
  });
  it("keeps the start when editing the end, and moves to the end after replacing the start", async () => {
    const change = vi.fn();
    const form = await mount(QuireDateRangePicker, { label: "Stay", name: "stay", defaultValue: { start: "2026-09-07", end: "2026-09-12" }, "onUpdate:modelValue": change });
    const [start, end] = form.querySelectorAll<HTMLElement>("[data-picker-value]");
    await press(end); expect(marked(form)).toEqual(["end"]);
    await press(day("2026-09-15"));
    expect(change).toHaveBeenLastCalledWith({ start: "2026-09-07", end: "2026-09-15" });
    expect(open()).toBe(false);
    await press(form.querySelector('[data-endpoint="start"]') ?? start); expect(marked(form)).toEqual(["start"]);
    await press(day("2026-09-09")); expect(marked(form)).toEqual(["end"]);
    expect(form.querySelector('[data-endpoint="start"]')!.textContent).toBe("2026-09-09");
    expect(new FormData(form).get("stay[start]")).toBe("2026-09-07");
    await press(form.querySelector('[data-endpoint="start"]')); expect(open()).toBe(true); expect(marked(form)).toEqual(["start"]);
    await press(day("2026-09-10")); await press(day("2026-09-11"));
    expect(change).toHaveBeenLastCalledWith({ start: "2026-09-10", end: "2026-09-11" });
  });
  it.each([["date-time", QuireDateTimeRangePicker], ["time", QuireTimeRangePicker]] as const)("switches a confirmed %s range between sides without closing or committing", async (_, component) => {
    const change = vi.fn();
    const form = await mount(component, { label: "Shift", "onUpdate:modelValue": change });
    await press(form.querySelector('[data-endpoint="end"]')); expect(marked(form)).toEqual(["end"]);
    await press(form.querySelector('[data-endpoint="start"]')); expect(marked(form)).toEqual(["start"]);
    expect(open()).toBe(true);
    expect(change).not.toHaveBeenCalled();
  });
  it("names the dialog surface it controls, so an enclosing dialog lets focus enter", async () => {
    const form = await mount(QuireDatePicker, { label: "Due" });
    await press(form.querySelector("[data-picker-value]"));
    const id = form.querySelector("[data-picker-value]")!.getAttribute("aria-controls")!;
    expect(document.getElementById(id)?.getAttribute("role")).toBe("dialog");
  });
  it("leaves an independent input in the panel footer typeable", async () => {
    await mount(QuireDatePicker, { label: "Due", defaultOpen: true }, { footer: () => h(QuireDateInput, { label: "Other" }) });
    expect(document.querySelectorAll('[role="spinbutton"]')).toHaveLength(3);
  });
  it("keeps segments and the opening button when typing is enabled", async () => {
    const form = await mount(QuireDatePicker, { label: "Due", editable: true, openOnFocus: false });
    expect(form.querySelectorAll('[role="spinbutton"]')).toHaveLength(3);
    await press(form.querySelector('[role="spinbutton"]')); expect(open()).toBe(false);
    await press(form.querySelector('[aria-label="Open Due calendar"]')); expect(open()).toBe(true);
  });
});
