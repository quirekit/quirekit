// @vitest-environment happy-dom
import { createApp, h, nextTick, ref, type Component } from "vue";
import { afterEach, expect, it, vi } from "vitest";
import Toolbar from "../toolbar.vue";
import SheetActions from "./sheet-actions.vue";
import { toolbarSheetClosesOn, toolbarSheetDismissal, toolbarSheetEntries, toolbarUsesSheet } from "../../../components/toolbar/items/sheet-entries";
import type { QuireKitMenuEntry } from "../../../components/menu/types";
import type { QuireKitToolbarExecuteEvent } from "../../../components/toolbar/types";

const cleanups: (() => void)[] = [];
afterEach(() => { for (const cleanup of cleanups.splice(0)) cleanup(); });

it("retains file identity, scope and availability on a narrow touch sheet", () => {
  const rows = toolbarSheetEntries([
    { value: "png", label: "Image", fileKind: "image", suffix: ".png", description: "Current slide" },
    { value: "print", label: "Print", disabled: true, reason: "View only" }
  ]);
  expect(rows[0]).toMatchObject({ fileKind: "image", label: "Image", text: "Image · .png · Current slide", description: ".png · Current slide" });
  expect(rows[1]).toMatchObject({ disabledReason: "View only", text: "Print · View only" });
});

const fonts: QuireKitMenuEntry[] = [
  { value: "fonts", label: "Font", kind: "radio-group", selectedValue: "serif", children: [{ value: "sans", label: "Sans" }, { value: "serif", label: "Serif" }] },
  { value: "line", label: "", kind: "separator" },
  { value: "ruler", label: "Ruler", checked: false },
  { value: "manage", label: "Manage fonts", icon: "settings" }
];

it("maps radio options and checkable rows to toggles and keeps checkable choices open", () => {
  const entries = toolbarSheetEntries(fonts);
  expect(entries[0]).toMatchObject({ kind: "group", children: [{ value: "sans", kind: "toggle", pressed: false }, { value: "serif", kind: "toggle", pressed: true }] });
  expect(entries[1]?.kind).toBe("separator");
  expect(entries[2]).toMatchObject({ kind: "toggle", pressed: false });
  expect(entries[3]).toMatchObject({ value: "manage", icon: "settings" });
  expect(toolbarSheetClosesOn(fonts, "serif")).toBe(true);
  expect(toolbarSheetClosesOn(fonts, "ruler")).toBe(false);
  expect(toolbarSheetClosesOn(fonts, "manage")).toBe(true);
});

it("opens a mobile menu entry as a bottom sheet and closes it after a choice", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const events: QuireKitToolbarExecuteEvent[] = [];
  const mode = ref<"mobile" | "desktop">("mobile");
  const app = createApp({ render: () => h(Toolbar, { label: "Format", mode: mode.value, popupPresentation: "bottom", overflow: "visible",
    items: [{ value: "font", label: "Font", kind: "menu", text: "Serif", items: fonts }],
    onExecute: (event: QuireKitToolbarExecuteEvent) => events.push(event) }) });
  app.mount(host);
  cleanups.push(() => { app.unmount(); host.remove(); });
  await nextTick();
  host.querySelector<HTMLButtonElement>('[aria-label="Font"]')!.click();
  await vi.waitFor(() => expect(document.querySelector('.qk-drawer__content[role="dialog"]')).not.toBeNull());
  const sheet = document.querySelector<HTMLElement>('.qk-drawer__content[role="dialog"]')!;
  expect(sheet.querySelector('[aria-label="Serif"]')?.getAttribute("aria-pressed")).toBe("true");
  sheet.querySelector<HTMLButtonElement>('[aria-label="Sans"]')!.click();
  expect(events.map(event => [event.source, event.value, event.path])).toEqual([["menu", "sans", ["font", "sans"]]]);
  await vi.waitFor(() => expect(document.querySelector('.qk-drawer__content[role="dialog"]')).toBeNull());
});

it("keeps menus anchored unless the toolbar asks for bottom sheets", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp({ render: () => h(Toolbar, { label: "Selection", mode: "mobile", overflow: "visible",
    items: [{ value: "more", label: "More", kind: "menu", trigger: "disclosure", items: fonts }] }) });
  app.mount(host);
  cleanups.push(() => { app.unmount(); host.remove(); });
  await nextTick();
  host.querySelector<HTMLButtonElement>('[aria-label="More"]')!.click();
  await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());
  expect(document.querySelector('.qk-drawer__content[role="dialog"]')).toBeNull();
});

it("prevents unavailable submenus from reopening through a selectable sheet child", () => {
  const rows = toolbarSheetEntries([
    { value: "empty", label: "Hidden", kind: "group", children: [] },
    { value: "blocked", label: "Restricted", kind: "submenu", disabled: true, reason: "Protected", children: fonts },
  ]);
  expect(rows).toHaveLength(1);
  expect(rows[0]?.children?.[0]?.children?.[1]).toMatchObject({
    value: "serif", disabled: true, disabledReason: "Protected", pressed: true
  });
  expect(fonts[0]?.children?.[1]?.disabled).toBeUndefined();
});

it("shares the popup policy for menu rows, custom bodies and external disclosures", () => {
  const item = { label: "Style", value: "style" };
  expect(toolbarUsesSheet({ ...item, kind: "menu", items: fonts }, false, true)).toBe(false);
  expect(toolbarUsesSheet({ ...item, kind: "split", items: fonts }, true, true)).toBe(true);
  expect(toolbarUsesSheet({ ...item, kind: "split", contentRenderer: "presets" }, true, true)).toBe(false);
  expect(toolbarUsesSheet({ ...item, kind: "selector", contentRenderer: "families" }, true, false)).toBe(true);
  expect(toolbarUsesSheet({ ...item, kind: "disclosure" }, true, false)).toBe(false);
  expect(toolbarUsesSheet({ ...item, kind: "disclosure" }, true, true)).toBe(true);
  expect(toolbarUsesSheet({ ...item, kind: "disclosure", contentRenderer: "colors" }, true, false)).toBe(true);
  expect(toolbarUsesSheet({ ...item, kind: "custom" }, true, true)).toBe(false);
});

it("leaves split actions immediate and presents only menu choices on a touch sheet", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const events: QuireKitToolbarExecuteEvent[] = [];
  const app = createApp({ render: () => h(Toolbar, { label: "Format", mode: "mobile", popupPresentation: "bottom", overflow: "visible",
    items: [{ value: "font", label: "Apply font", kind: "split", disclosureLabel: "Choose font", items: fonts }],
    onExecute: (event: QuireKitToolbarExecuteEvent) => events.push(event) }) });
  app.mount(host);
  cleanups.push(() => { app.unmount(); host.remove(); });
  await nextTick();
  host.querySelector<HTMLButtonElement>('button[aria-label="Apply font"]')!.click();
  expect(events[0]).toMatchObject({ source: "action", value: "font" });
  host.querySelector<HTMLButtonElement>('[aria-label="Choose font"]')!.click();
  await vi.waitFor(() => expect(document.querySelector('.qk-drawer__content[role="dialog"]')).not.toBeNull());
  const sheet = document.querySelector<HTMLElement>('.qk-drawer__content[role="dialog"]')!;
  sheet.querySelector<HTMLButtonElement>('[aria-label="Sans"]')!.click();
  expect(events[1]).toMatchObject({ source: "menu", value: "sans", path: ["font", "sans"] });
  await vi.waitFor(() => expect(document.querySelector('.qk-drawer__content[role="dialog"]')).toBeNull());
});

it("offers Cancel unless settings already apply while the sheet stays open", () => {
  const item = { label: "Style", value: "style", kind: "disclosure" as const };
  expect(toolbarSheetDismissal(item)).toBe("done");
  expect(toolbarSheetDismissal({ ...item, dismissal: "cancel" })).toBe("cancel");
  expect(toolbarSheetDismissal({ ...item, items: fonts })).toBe("done");
  expect(toolbarSheetDismissal({ ...item, items: fonts.filter(row => row.value !== "ruler") })).toBe("cancel");
  expect(toolbarSheetDismissal({ ...item, items: [{ value: "keep", label: "Keep", closeOnSelect: false }] })).toBe("done");
});

it("places a draft's own action beside Cancel in the sheet footer and in the body elsewhere", async () => {
  const body: Component = { render: () => h("section", { "data-body": "" }, [
    h(SheetActions, null, { default: ({ sheet }: { /** Footer placement. */ sheet: boolean }) => h("button", { "data-apply": String(sheet) }, "Apply") })
  ]) };
  for (const presentation of ["bottom", "anchored"] as const) {
    const host = document.createElement("div");
    document.body.append(host);
    const app = createApp({ render: () => h(Toolbar, { label: "Page", mode: "mobile", popupPresentation: presentation, overflow: "visible",
      renderers: { draft: body }, items: [{ value: "grid", label: "Grid", kind: "disclosure", contentRenderer: "draft" }] }) });
    app.mount(host);
    const close = () => { app.unmount(); host.remove(); };
    cleanups.push(close);
    await nextTick();
    host.querySelector<HTMLButtonElement>('[aria-label="Grid"]')!.click();
    const bottom = presentation === "bottom";
    await vi.waitFor(() => expect(document.querySelector(`[data-apply="${bottom}"]`)).not.toBeNull());
    expect(!!document.querySelector("[data-body] [data-apply]")).toBe(!bottom);
    const footer = document.querySelector(".qk-toolbar__sheet-footer");
    if (bottom) expect([...footer!.querySelectorAll("button")].map(button => button.textContent!.trim())).toEqual(["取消", "Apply"]);
    else expect(footer).toBeNull();
    cleanups.pop();
    close();
  }
});
