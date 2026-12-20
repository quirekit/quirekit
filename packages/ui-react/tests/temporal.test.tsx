// @vitest-environment happy-dom
import { StrictMode, act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  QuireCalendar, QuireDateInput, QuireTimeInput, QuireDatePicker, QuireTimePicker,
  QuireDateRangePicker, QuireTimeRangePicker, QuireDateTimePicker, QuireDateTimeRangePicker
} from "../src/temporal";
import { QuireLocaleProvider } from "../src/providers/context";

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

/** @param children - Field being tested. @returns Form after effects and overlay positioning. */
async function render(children: ReactNode) {
  await act(() => root.render(<StrictMode><QuireLocaleProvider locale="en"><form>{children}</form></QuireLocaleProvider></StrictMode>));
  return host.querySelector("form")!;
}

test("calendar keeps a stable two-month grid and protects blocked dates in the middle of a range", async () => {
  const change = vi.fn();
  const form = await render(<QuireCalendar label="Window" numberOfMonths={2} selectionMode="range" defaultValue={["2026-09-01"]}
    defaultFocusedValue="2026-09-01" isDateUnavailable={date => date === "2026-09-03"} onValueChange={change} />);
  expect(form.querySelectorAll(".qk-calendar__month")).toHaveLength(2);
  expect(form.querySelectorAll(".qk-calendar__month tbody tr")).toHaveLength(12);
  const day = (date: string) => form.querySelector<HTMLElement>('.qk-calendar__day[data-value="' + date + '"]')!;
  await act(async () => { day("2026-09-05").click(); });
  expect(change).not.toHaveBeenCalled();
  expect(form.querySelector('[role="status"]')?.textContent).toContain("2026-09-03");
  await act(async () => { day("2026-09-02").click(); });
  expect(change).toHaveBeenCalledWith(["2026-09-01", "2026-09-02"]);
});

test("segmented controls keep native calendar and 24-hour values independent of locale, reset, and reject controlled edits", async () => {
  const edit = vi.fn();
  const form = await render(<>
    <QuireDateInput label="Day" name="date" clearable defaultValue="2028-02-29" />
    <QuireTimeInput label="Clock" name="time" clearable value="20:31:29" granularity="second" hourCycle={12} onValueChange={edit} />
  </>);
  const buttons = form.querySelectorAll("button");
  expect(new FormData(form).get("date")).toBe("2028-02-29");
  expect(new FormData(form).get("time")).toBe("20:31:29");
  await act(async () => { buttons[0]!.click(); });
  expect(new FormData(form).get("date")).toBe("");
  await act(async () => { buttons[1]!.click(); });
  expect(edit).toHaveBeenCalledWith(null);
  expect(new FormData(form).get("time")).toBe("20:31:29");
  await act(async () => { form.reset(); });
  expect(new FormData(form).get("date")).toBe("2028-02-29");
});

/** @param control - Mounted native control. @returns Activation after the Ark machine settles. */
async function click(control: HTMLElement) {
  await act(async () => { control.click(); await new Promise(resolve => setTimeout(resolve, 10)); });
}

/** @param text - Localized action to activate. @returns The corresponding visible button. */
function button(text: string) {
  const button = Array.from(document.querySelectorAll("button")).find(item => item.textContent === text);
  if (!button) throw new Error("Missing action " + text);
  return button;
}

test("date picker opens by keyboard, chooses a day, and does not reopen on focus restoration", async () => {
  const change = vi.fn();
  const form = await render(<QuireDatePicker presentation="desktop" label="Due" name="due" defaultValue="2026-09-01"
    editable openOnFocus={false} onValueChange={change} />);
  const segment = form.querySelector<HTMLElement>('[role="spinbutton"]')!;
  await act(async () => {
    segment.focus();
    segment.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", altKey: true, bubbles: true, cancelable: true }));
  });
  await click(document.querySelector<HTMLElement>('.qk-calendar__day[data-value="2026-09-07"]')!);
  expect(change).toHaveBeenCalledExactlyOnceWith("2026-09-07");
  expect(new FormData(form).get("due")).toBe("2026-09-07");
  expect(document.querySelector(".qk-calendar")).toBeNull();
});

test("date range rejects a reversed shortcut, then atomically submits and clears two labelled fields", async () => {
  const change = vi.fn();
  const form = await render(<QuireDateRangePicker label="Interval" name="period" presentation="desktop" defaultOpen
    onValueChange={change} footer={({ selectRange }) => <>
      <button onClick={() => selectRange({ start: "2026-09-11", end: "2026-09-10" })}>Reverse</button>
      <button onClick={() => selectRange({ start: "2026-09-01", end: "2026-09-10" })}>Preset</button>
    </>} />);
  expect(document.querySelectorAll(".qk-calendar__month")).toHaveLength(2);
  await click(button("Reverse"));
  expect(change).not.toHaveBeenCalled();
  expect(document.querySelector('[role="status"]')?.textContent).toBeTruthy();
  await click(button("Preset"));
  expect(change).toHaveBeenCalledExactlyOnceWith({ start: "2026-09-01", end: "2026-09-10" });
  expect(new FormData(form).get("period[end]")).toBe("2026-09-10");
  await click(form.querySelector<HTMLElement>('[aria-label="Clear date range"]')!);
  expect(new FormData(form).get("period[start]")).toBe("");
  expect(new FormData(form).get("period[end]")).toBe("");
});

test("clock shortcuts update only a draft, respect step validity and cancel without publishing", async () => {
  const change = vi.fn();
  const form = await render(<QuireTimePicker label="Alarm" name="alarm" defaultValue="08:30" minuteStep={15}
    defaultOpen presentation="desktop" onValueChange={change} footer={({ setTime }) => <>
      <button onClick={() => setTime("10:07")}>Off step</button>
      <button onClick={() => setTime("10:15")}>Preset</button>
    </>} />);
  expect(document.querySelectorAll('[role="listbox"]')).toHaveLength(2);
  await click(button("Off step"));
  expect(button("Confirm").disabled).toBe(true);
  await click(button("Preset"));
  expect(new FormData(form).get("alarm")).toBe("08:30");
  await click(button("Cancel"));
  expect(change).not.toHaveBeenCalled();
  await click(form.querySelector<HTMLButtonElement>("[data-picker-value]")!);
  await click(button("Preset"));
  await click(button("Confirm"));
  expect(change).toHaveBeenCalledExactlyOnceWith("10:15");
  expect(new FormData(form).get("alarm")).toBe("10:15");
});

test("time ranges allow next-day values only when enabled; bottom sheets expose one endpoint at a time", async () => {
  const change = vi.fn();
  const form = await render(<QuireTimeRangePicker label="Shift" name="shift" presentation="bottom" defaultOpen allowOvernight
    defaultValue={{ start: "22:00", end: "02:00" }} onValueChange={change} />);
  expect(document.querySelector(".qk-picker__sheet")).toBeTruthy();
  expect(document.querySelectorAll('[role="listbox"]')).toHaveLength(2);
  expect(document.querySelectorAll('[role="tab"]')).toHaveLength(2);
  await click(button("Confirm"));
  expect(change).toHaveBeenCalledExactlyOnceWith({ start: "22:00", end: "02:00" });
  expect(new FormData(form).get("shift[start]")).toBe("22:00");
});

test("date-time draft validates the combined civil time and never serializes a timezone", async () => {
  const change = vi.fn();
  const form = await render(<QuireDateTimePicker label="Due" name="due" defaultValue="2026-09-01 09:15"
    min="2026-09-01 09:00" granularity="minute" defaultOpen presentation="desktop" onValueChange={change}
    footer={({ setDateTime }) => <>
      <button onClick={() => setDateTime("2026-09-01 08:59")}>Early</button>
      <button onClick={() => setDateTime("2026-09-02 08:59")}>Later</button>
    </>} />);
  await click(button("Early"));
  expect(button("Confirm").disabled).toBe(true);
  await click(button("Later"));
  await click(button("Confirm"));
  expect(change).toHaveBeenCalledExactlyOnceWith("2026-09-02 08:59");
  expect(new FormData(form).get("due")).toBe("2026-09-02 08:59");
});

test("date-time range uses two independent desktops and submits the complete valid pair", async () => {
  const change = vi.fn();
  const value = { start: "2026-09-02 09:15", end: "2026-09-03 10:30" };
  const form = await render(<QuireDateTimeRangePicker label="Window" name="period" defaultValue={value}
    defaultOpen presentation="desktop" rangeLayout="dual" granularity="minute" onValueChange={change} />);
  expect(document.querySelectorAll(".qk-calendar")).toHaveLength(2);
  await click(button("Confirm"));
  expect(change).toHaveBeenCalledExactlyOnceWith(value);
  expect(new FormData(form).get("period[end]")).toBe(value.end);
});

test("facades route explicit modes to stable endpoint and precision contracts", async () => {
  const form = await render(<>
    <QuireDatePicker range showTime label="With time" name="a" defaultValue={{ start: "2026-09-01 09:00", end: null }} />
    <QuireDatePicker range label="Dates" name="b" defaultValue={{ start: "2026-09-01", end: "2026-09-02" }} />
    <QuireTimePicker range label="Hours" name="c" defaultValue={{ start: "09:00", end: "10:00" }} />
    <QuireDatePicker showTime label="Single" name="d" defaultValue="2026-09-02 10:00" />
  </>);
  expect(Object.fromEntries(new FormData(form))).toEqual({
    "a[start]": "2026-09-01 09:00", "a[end]": "", "b[start]": "2026-09-01", "b[end]": "2026-09-02",
    "c[start]": "09:00", "c[end]": "10:00", d: "2026-09-02 10:00"
  });
});

test("controlled segment values synchronize programmatic replacements without manufacturing edits", async () => {
  const change = vi.fn();
  const form = await render(<QuireTimeInput label="Clock" name="time" value="10:12" onValueChange={change} />);
  await render(<QuireTimeInput label="Clock" name="time" value="16:48" onValueChange={change} />);
  expect(new FormData(form).get("time")).toBe("16:48");
  expect(form.querySelector('[role="spinbutton"]')?.textContent).toBe("16");
  await render(<QuireTimeInput label="Clock" name="time" value={null} onValueChange={change} />);
  expect(new FormData(form).get("time")).toBe("");
  expect(change).not.toHaveBeenCalled();
});

/** @returns Whether a desktop picker panel is open. */
const opened = () => document.querySelector('[data-scope="popover"][data-part="content"][data-state="open"]') !== null;
/** @param form - Owning form. @returns Sides marked as being edited. */
const marked = (form: HTMLElement) => Array.from(form.querySelectorAll<HTMLElement>("[data-active-endpoint] [data-picker-value]"), value => value.dataset["endpoint"]);

test.each([
  ["date", QuireDatePicker], ["date-time", QuireDateTimePicker], ["time", QuireTimePicker],
  ["date range", QuireDateRangePicker], ["date-time range", QuireDateTimeRangePicker], ["time range", QuireTimeRangePicker]
] as const)("%s opens from its value, padding and mark, and closes on the next press", async (_, Picker) => {
  const form = await render(<Picker label="Field" presentation="desktop" />);
  expect(form.querySelector('[role="spinbutton"]')).toBeNull();
  for (const selector of ["[data-picker-value]", ".qk-date-input__control, .qk-time-input__control", ".qk-picker__icon"]) {
    await click(form.querySelector<HTMLElement>(selector)!);
    expect(opened()).toBe(true);
    await click(form.querySelector<HTMLElement>(selector)!);
    expect(opened()).toBe(false);
  }
});

test("a field without typing opens with Down Arrow, stays closed on focus, clearing and while read-only", async () => {
  const form = await render(<>
    <QuireDatePicker label="Due" name="due" presentation="desktop" defaultValue="2026-09-07" />
    <QuireDatePicker label="Fixed" presentation="desktop" readOnly />
  </>);
  const [value, fixed] = Array.from(form.querySelectorAll<HTMLElement>("[data-picker-value]"));
  await act(async () => { value!.focus(); });
  await click(fixed!);
  await click(form.querySelector<HTMLElement>('[aria-label="Clear date"]')!);
  expect(opened()).toBe(false);
  expect(new FormData(form).get("due")).toBe("");
  await act(async () => {
    value!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    await new Promise(resolve => setTimeout(resolve, 10));
  });
  expect(opened()).toBe(true);
  // Enclosing dialogs only let focus enter a controlled dialog surface.
  expect(document.getElementById(value!.getAttribute("aria-controls")!)?.getAttribute("role")).toBe("dialog");
});

test("a date range keeps its start when editing the end, and moves on after replacing the start", async () => {
  const change = vi.fn();
  const form = await render(<QuireDateRangePicker label="Stay" name="stay" presentation="desktop"
    defaultValue={{ start: "2026-09-07", end: "2026-09-12" }} onValueChange={change} />);
  const side = (key: string) => form.querySelector<HTMLElement>('[data-endpoint="' + key + '"]')!;
  const day = (date: string) => document.querySelector<HTMLElement>('.qk-calendar__day[data-value="' + date + '"]')!;
  await click(side("end"));
  expect(marked(form)).toEqual(["end"]);
  await click(day("2026-09-15"));
  expect(change).toHaveBeenLastCalledWith({ start: "2026-09-07", end: "2026-09-15" });
  await click(side("start"));
  expect(marked(form)).toEqual(["start"]);
  await click(day("2026-09-09"));
  expect(marked(form)).toEqual(["end"]);
  expect(side("start").textContent).toBe("2026-09-09");
  expect(new FormData(form).get("stay[start]")).toBe("2026-09-07");
  await click(side("start"));
  expect(opened()).toBe(true);
  expect(marked(form)).toEqual(["start"]);
  await click(day("2026-09-10"));
  await click(day("2026-09-11"));
  expect(change).toHaveBeenLastCalledWith({ start: "2026-09-10", end: "2026-09-11" });
});

test.each([["date-time", QuireDateTimeRangePicker], ["time", QuireTimeRangePicker]] as const)(
  "a %s range switches sides without closing or committing", async (_, Picker) => {
    const change = vi.fn();
    const form = await render(<Picker label="Shift" presentation="desktop" onValueChange={change} />);
    await click(form.querySelector<HTMLElement>('[data-endpoint="end"]')!);
    expect(marked(form)).toEqual(["end"]);
    await click(form.querySelector<HTMLElement>('[data-endpoint="start"]')!);
    expect(marked(form)).toEqual(["start"]);
    expect(opened()).toBe(true);
    expect(change).not.toHaveBeenCalled();
  });
