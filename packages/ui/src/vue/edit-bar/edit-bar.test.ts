// @vitest-environment happy-dom
import { createApp, h, nextTick, ref } from "vue";
import { afterEach, expect, it, vi } from "vitest";
import EditBar from "./edit-bar.vue";
import type { QuireKitEditBarEntry, QuireKitEditBarKeyboardRequest } from "../../components/edit-bar/types";
import type { QuireKitToolbarExecuteEvent } from "../../components/toolbar/types";

const cleanups: (() => void)[] = [];
afterEach(() => { for (const cleanup of cleanups.splice(0)) cleanup(); });

/**
 * Mounts an edit bar with a text panel, an object entry and an immediate action.
 *
 * @returns Host element, reactive inputs and recorded outputs.
 */
function mountBar() {
  const host = document.createElement("div");
  document.body.append(host);
  const panel = ref<string | null>(null), keyboard = ref(true), table = ref(false);
  const requests: QuireKitEditBarKeyboardRequest[] = [], events: QuireKitToolbarExecuteEvent[] = [];
  const entries = (): QuireKitEditBarEntry[] => [
    { value: "text", label: "Text", text: "Aa", panel: [
      { value: "marks", label: "Marks", items: [{ value: "bold", label: "Bold", kind: "toggle", icon: "bold" }] }
    ] },
    { value: "table", label: "Table", icon: "table", hidden: !table.value, panel: [
      { value: "rows", label: "Rows", items: [{ value: "insert-row", label: "Insert row", icon: "plus" }] }
    ] },
    { value: "outline", label: "Outline", icon: "listTree" }
  ];
  const app = createApp({ render: () => h(EditBar, {
    label: "Edit", entries: entries(), keyboard: keyboard.value, panel: panel.value,
    more: [{ value: "find", label: "Find" }],
    "onUpdate:panel": (value: string | null) => { panel.value = value; },
    onKeyboardRequest: (request: QuireKitEditBarKeyboardRequest) => requests.push(request),
    onExecute: (event: QuireKitToolbarExecuteEvent) => events.push(event)
  }) });
  app.mount(host);
  cleanups.push(() => { app.unmount(); host.remove(); });
  return { host, panel, keyboard, table, requests, events };
}

it("replaces the keyboard with a panel and returns to typing from the same entry", async () => {
  const { host, panel, keyboard, requests } = mountBar();
  await nextTick();
  const text = host.querySelector<HTMLButtonElement>('[aria-label="Text"]')!;
  expect(host.querySelector("[data-qk-edit-bar-panel]")).toBeNull();
  expect(host.querySelector('[aria-label="Hide keyboard"], [aria-label="收起键盘"]')).not.toBeNull();

  text.click();
  keyboard.value = false;
  await nextTick();
  expect(panel.value).toBe("text");
  expect(requests).toEqual(["hide"]);
  expect(text.getAttribute("aria-expanded")).toBe("true");
  expect(host.querySelector('[data-qk-edit-bar-panel] [role="toolbar"].qk-toolbar--mobile')).not.toBeNull();

  text.click();
  await nextTick();
  expect(panel.value).toBeNull();
  expect(requests).toEqual(["hide", "show"]);
});

it("closes the panel when the system keyboard comes back", async () => {
  const { panel, keyboard } = mountBar();
  panel.value = "text";
  keyboard.value = false;
  await nextTick();
  keyboard.value = true;
  await nextTick();
  expect(panel.value).toBeNull();
});

it("reports panel and More commands under their own paths", async () => {
  const { host, panel, keyboard, events } = mountBar();
  keyboard.value = false;
  panel.value = "text";
  await nextTick();
  host.querySelector<HTMLButtonElement>('[aria-label="Bold"]')!.click();
  host.querySelector<HTMLButtonElement>('[aria-label="Outline"]')!.click();
  expect(events.map(event => event.path)).toEqual([["text", "marks", "bold"], ["outline"]]);
});

it("shows an object entry only while its object is current, without moving the others", async () => {
  const { host, table } = mountBar();
  await nextTick();
  /** @returns Accessible names of the bar entries in order. */
  const names = () => [...host.querySelectorAll(".qk-edit-bar__bar [data-qk-toolbar-item]")].map(item => item.getAttribute("aria-label"));
  const before = names();
  table.value = true;
  await nextTick();
  const after = names();
  expect(after.filter(name => name !== "Table")).toEqual(before);
  expect(after.indexOf("Table")).toBe(after.indexOf("Text") + 1);
});

it("lists overflow entries in More and opens their panel from there", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const panel = ref<string | null>(null);
  const requests: QuireKitEditBarKeyboardRequest[] = [], events: QuireKitToolbarExecuteEvent[] = [];
  const app = createApp({ render: () => h(EditBar, {
    label: "Edit", panel: panel.value, more: [{ value: "find", label: "Find" }],
    entries: [
      { value: "text", label: "Text", text: "Aa", panel: [{ value: "marks", label: "Marks", items: [{ value: "bold", label: "Bold" }] }] },
      { value: "page", label: "Page", placement: "more", panel: [{ value: "setup", label: "Setup", items: [{ value: "margins", label: "Margins" }] }] }
    ],
    "onUpdate:panel": (value: string | null) => { panel.value = value; },
    onKeyboardRequest: (request: QuireKitEditBarKeyboardRequest) => requests.push(request),
    onExecute: (event: QuireKitToolbarExecuteEvent) => events.push(event)
  }) });
  app.mount(host);
  cleanups.push(() => { app.unmount(); host.remove(); });
  await nextTick();
  expect(host.querySelector('.qk-edit-bar__bar [aria-label="Page"]')).toBeNull();
  host.querySelector<HTMLButtonElement>('.qk-edit-bar__bar [aria-label="More"], .qk-edit-bar__bar [aria-label="更多"]')!.click();
  await vi.waitFor(() => expect(document.querySelector('.qk-drawer__content[role="dialog"]')).not.toBeNull());
  const sheet = document.querySelector<HTMLElement>('.qk-drawer__content[role="dialog"]')!;
  expect([...sheet.querySelectorAll("[data-qk-toolbar-item]")].map(item => item.getAttribute("aria-label"))).toEqual(["Page", "Find"]);
  sheet.querySelector<HTMLButtonElement>('[aria-label="Page"]')!.click();
  await nextTick();
  expect(panel.value).toBe("page");
  expect(requests).toEqual(["hide"]);
  expect(host.querySelector("[data-qk-edit-bar-panel] [aria-label=\"Margins\"]")).not.toBeNull();
  expect(events).toEqual([]);
});
