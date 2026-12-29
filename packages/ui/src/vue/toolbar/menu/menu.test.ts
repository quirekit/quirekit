// @vitest-environment happy-dom
import { createApp, h, nextTick, ref } from "vue";
import { afterEach, expect, it } from "vitest";
import type { QuireKitToolbarEntry, QuireKitToolbarExecuteEvent, QuireKitToolbarOpenChangeEvent } from "../../../components/toolbar/types";
import type { QuireKitToolbarRendererScope } from "../items/types";
import Toolbar from "../toolbar.vue";

const cleanup: Array<() => void> = [];
afterEach(() => { cleanup.splice(0).forEach(dispose => dispose()); });
/** Lets menu and popover machines settle. */
async function settle(): Promise<void> {
  await nextTick(); await new Promise(resolve => setTimeout(resolve, 30)); await nextTick();
}
/** @param label - Visible name. @returns The menu row. */
function row(label: string): HTMLElement {
  return [...document.querySelectorAll<HTMLElement>(".qk-menu__item")].find(item => item.textContent?.trim() === label)!;
}
/** @param label - Row pointed at and pressed, in that order, as a mouse does. */
async function choose(label: string): Promise<void> {
  document.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "mouse", bubbles: true }));
  row(label).dispatchEvent(new PointerEvent("pointermove", { pointerType: "mouse", bubbles: true }));
  await settle();
  row(label).click(); await settle();
}

/** @returns A toolbar with resident entries and its recorded events. */
async function mount() {
  const executed: QuireKitToolbarExecuteEvent[] = [], opened: QuireKitToolbarOpenChangeEvent[] = [];
  const expanded = ref(false);
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp({ render: () => h(Toolbar, {
    label: "Insert", overflow: "menu",
    items: [
      { value: "image", label: "Image" },
      { value: "marks", label: "Show marks", kind: "menu", overlayProps: { closeOnSelect: false },
        children: [{ value: "hidden", label: "Hidden text", kind: "toggle", pressed: false }] },
      { value: "extra", label: "Extra", kind: "group", collapse: "always", children: [
        { value: "video", label: "Video" },
        { value: "symbol", label: "Symbol", kind: "disclosure", contentRenderer: "symbols", expanded: expanded.value },
        { value: "rule", label: "Rule", kind: "disclosure", contentRenderer: "rules" }
      ] }
    ] satisfies QuireKitToolbarEntry[],
    renderers: { symbols: ({ scope }: { scope: QuireKitToolbarRendererScope }) => h("button", { "data-symbol": "", onClick: () => scope.execute("Ω") }, "Ω"),
      rules: () => h("button", { "data-rule": "" }, "―") },
    onExecute: (event: QuireKitToolbarExecuteEvent) => { executed.push(event); if (event.source === "popup") expanded.value = false; },
    onOpenChange: (event: QuireKitToolbarOpenChangeEvent) => { opened.push(event); if (event.item.value === "symbol") expanded.value = event.expanded; }
  }) });
  app.mount(host);
  cleanup.push(() => { app.unmount(); host.remove(); });
  await settle();
  return { host, executed, opened };
}

it("keeps resident entries in a labelled menu and sends their own events", async () => {
  const { host, executed } = await mount();
  expect(host.querySelector('[aria-label="Video"]')).toBeNull();
  const more = host.querySelector<HTMLButtonElement>("[data-qk-toolbar-more] button")!;
  expect(more.textContent).toContain("更多");
  more.click(); await settle();
  expect(document.querySelector(".qk-menu__group-label")?.textContent).toBe("Extra");
  await choose("Video");
  expect(executed).toMatchObject([{ value: "video", path: ["extra", "video"], source: "action" }]);
  expect(more.getAttribute("aria-expanded")).toBe("false");
});

it("opens a control's panel from its row and closes it with the control", async () => {
  const { host, executed, opened } = await mount();
  host.querySelector<HTMLButtonElement>("[data-qk-toolbar-more] button")!.click(); await settle();
  await choose("Symbol");
  expect(opened).toMatchObject([{ path: ["extra", "symbol"], expanded: true }]);
  document.querySelector<HTMLButtonElement>("[data-symbol]")!.click(); await settle();
  expect(executed).toMatchObject([{ value: "symbol", path: ["extra", "symbol"], source: "popup", payload: "Ω" }]);
  expect(document.querySelector("[data-symbol]")).toBeNull();
});

it("leaves a menu of toggles open for further choices", async () => {
  const { host, executed } = await mount();
  const marks = host.querySelector<HTMLButtonElement>('button[aria-label="Show marks"]')!;
  marks.click(); await settle();
  await choose("Hidden text");
  expect(executed).toMatchObject([{ value: "hidden", path: ["marks", "hidden"], source: "toggle", pressed: true }]);
  expect(marks.getAttribute("aria-expanded")).toBe("true");
});

it("returns focus to the menu button and keeps the next panel open while it is used", async () => {
  const { host } = await mount();
  const more = host.querySelector<HTMLButtonElement>("[data-qk-toolbar-more] button")!;
  more.click(); await settle();
  await choose("Symbol");
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await settle();
  expect(document.querySelector("[data-symbol]")).toBeNull();
  expect(document.activeElement).toBe(more);
  more.click(); await settle();
  await choose("Rule");
  const rule = document.querySelector<HTMLButtonElement>("[data-rule]")!;
  rule.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "mouse", bubbles: true, composed: true }));
  rule.click(); await settle();
  expect(document.querySelector("[data-rule]")).toBe(rule);
});
