// @vitest-environment happy-dom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { QuireKitToolbarEntry, QuireKitToolbarExecuteEvent, QuireKitToolbarOpenChangeEvent } from "@quirekit/ui/shared";
import { QuireToolbar } from "../src/toolbar/toolbar";
import type { QuireKitToolbarRendererScope } from "../src/toolbar/types";

let host: HTMLElement, app: Root;
const executed: QuireKitToolbarExecuteEvent[] = [], opened: QuireKitToolbarOpenChangeEvent[] = [];

/** @param props - Live panel state. @returns The panel's single choice. */
function Symbols({ scope }: { scope: QuireKitToolbarRendererScope }) {
  return <button data-symbol="" onClick={() => scope.execute("Ω")}>Ω</button>;
}
/** @returns A panel without a choice. */
function Rules() { return <button data-rule="">―</button>; }
const renderers = { symbols: Symbols, rules: Rules };

/** @returns A toolbar with resident entries. */
function Fixture() {
  const [expanded, expand] = useState(false);
  const items: QuireKitToolbarEntry[] = [
    { value: "image", label: "Image" },
    { value: "marks", label: "Show marks", kind: "menu", overlayProps: { closeOnSelect: false },
      children: [{ value: "hidden", label: "Hidden text", kind: "toggle", pressed: false }] },
    { value: "extra", label: "Extra", kind: "group", collapse: "always", children: [
      { value: "video", label: "Video" },
      { value: "symbol", label: "Symbol", kind: "disclosure", contentRenderer: "symbols", expanded },
      { value: "rule", label: "Rule", kind: "disclosure", contentRenderer: "rules" }
    ] }
  ];
  return <QuireToolbar label="Insert" overflow="menu" items={items} renderers={renderers}
    onExecute={event => { executed.push(event); if (event.source === "popup") expand(false); }}
    onOpenChange={event => { opened.push(event); if (event.item.value === "symbol") expand(event.expanded); }} />;
}

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  executed.length = opened.length = 0;
  host = document.createElement("div");
  document.body.append(host);
  app = createRoot(host);
  await act(() => app.render(<Fixture />));
});
afterEach(async () => { await act(() => app.unmount()); host.remove(); vi.unstubAllGlobals(); });

/** @param run - Interaction to settle, including deferred menu and popover work. */
async function settle(run: () => void): Promise<void> {
  await act(async () => { run(); await new Promise(resolve => setTimeout(resolve, 30)); });
}
/** @param label - Row pointed at and pressed, in that order, as a mouse does. */
async function choose(label: string): Promise<void> {
  const row = [...document.querySelectorAll<HTMLElement>(".qk-menu__item")].find(item => item.textContent?.trim() === label)!;
  document.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "mouse", bubbles: true }));
  await settle(() => row.dispatchEvent(new PointerEvent("pointermove", { pointerType: "mouse", bubbles: true })));
  await settle(() => row.click());
}

test("keeps resident entries in a labelled menu and sends their own events", async () => {
  expect(host.querySelector('[aria-label="Video"]')).toBeNull();
  const more = host.querySelector<HTMLButtonElement>("[data-qk-toolbar-more] button")!;
  expect(more.textContent).toContain("更多");
  await settle(() => more.click());
  expect(document.querySelector(".qk-menu__group-label")?.textContent).toBe("Extra");
  await choose("Video");
  expect(executed).toMatchObject([{ value: "video", path: ["extra", "video"], source: "action" }]);
  expect(more.getAttribute("aria-expanded")).toBe("false");
});

test("opens a control's panel from its row and closes it with the control", async () => {
  await settle(() => host.querySelector<HTMLButtonElement>("[data-qk-toolbar-more] button")!.click());
  await choose("Symbol");
  expect(opened).toMatchObject([{ path: ["extra", "symbol"], expanded: true }]);
  await settle(() => document.querySelector<HTMLButtonElement>("[data-symbol]")!.click());
  expect(executed).toMatchObject([{ value: "symbol", path: ["extra", "symbol"], source: "popup", payload: "Ω" }]);
  expect(document.querySelector("[data-symbol]")).toBeNull();
});

test("leaves a menu of toggles open for further choices", async () => {
  const marks = host.querySelector<HTMLButtonElement>('button[aria-label="Show marks"]')!;
  await settle(() => marks.click());
  await choose("Hidden text");
  expect(executed).toMatchObject([{ value: "hidden", path: ["marks", "hidden"], source: "toggle", pressed: true }]);
  expect(marks.getAttribute("aria-expanded")).toBe("true");
});

test("returns focus to the menu button and keeps the next panel open while it is used", async () => {
  const more = host.querySelector<HTMLButtonElement>("[data-qk-toolbar-more] button")!;
  await settle(() => more.click());
  await choose("Symbol");
  await settle(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  expect(document.querySelector("[data-symbol]")).toBeNull();
  expect(document.activeElement).toBe(more);
  await settle(() => more.click());
  await choose("Rule");
  const rule = document.querySelector<HTMLButtonElement>("[data-rule]")!;
  await settle(() => rule.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "mouse", bubbles: true, composed: true })));
  await settle(() => rule.click());
  expect(document.querySelector("[data-rule]")).toBe(rule);
});
