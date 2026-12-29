// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { QuireKitCommandListItem } from "@quirekit/ui/shared";
import { QuireLocaleProvider } from "../src/providers/context";
import { QuireCommandList } from "../src/commands";

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const items: QuireKitCommandListItem[] = [{ key: "a", label: "A" }, { key: "show", label: "Display", value: "Auto", children: [
  { key: "auto", label: "Auto", checked: true }, { key: "hide", label: "Hide", checked: false }] }];

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** @param wide - Whether the viewport leaves room for a side menu. @returns Chosen keys. */
async function render(wide: boolean) {
  vi.spyOn(window, "matchMedia").mockReturnValue({ matches: wide, addEventListener() {}, removeEventListener() {} } as never);
  const selected: string[] = [];
  await act(() => root.render(<QuireLocaleProvider locale="en"><QuireCommandList label="Commands" items={items} onSelect={key => selected.push(key)}/></QuireLocaleProvider>));
  return selected;
}
/** @param index - Row clicked in the list. */
const press = (index: number) => act(async () => host.querySelectorAll("button")[index]!.click());
/** @returns Rows on screen by accessible name. */
const names = () => [...host.querySelectorAll("button")].map(row => row.getAttribute("aria-label"));

test("a touch layout turns to a page of options and returns to the same row", async () => {
  const selected = await render(false);
  expect(names()).toEqual(["A", "Display: Auto"]);
  await press(1);
  expect(names()).toEqual(["Back · Display", "Auto", "Hide"]);
  expect(document.activeElement?.getAttribute("data-command-key")).toBe("auto");
  await press(0);
  expect(document.activeElement?.getAttribute("data-command-key")).toBe("show");
  await press(1);
  await press(2);
  expect(selected).toEqual(["hide"]);
});

test("a pointer layout opens the options in a menu beside the row", async () => {
  await render(true);
  await press(1);
  expect(host.querySelectorAll("button")[1]!.getAttribute("aria-expanded")).toBe("true");
  expect([...document.querySelectorAll('[role="menuitemradio"]')].map(option => option.textContent?.trim())).toEqual(["Auto", "Hide"]);
});
