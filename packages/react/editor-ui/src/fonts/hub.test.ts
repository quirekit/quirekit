// @vitest-environment happy-dom
import { StrictMode, act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EditorFontHub } from "./hub";
import type { EditorFontFamily, EditorFontLibrary } from "./types";

const host = document.createElement("div");
let root: ReturnType<typeof createRoot>;
const family = { family: "Example", sourceId: "test", familyId: "original" };
const alternate = { ...family, familyId: "alternative" };

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

/** @returns A host with the same lifecycle as web fonts, without an external network request. */
function createLibrary() {
  const listeners = new Set<() => void>();
  const importedFamilies: EditorFontFamily[] = [];
  const library: EditorFontLibrary<EditorFontFamily> = {
    families: [family, alternate],
    sources: [{ id: "test", label: "Test" }],
    recentFamilies: [],
    importedFamilies,
    subscribe: listener => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    previewFamily: vi.fn(async () => {}),
    importFamily: vi.fn(async (font: EditorFontFamily) => {
      importedFamilies.push(font);
      listeners.forEach(listener => listener());
    }),
    removeFamily: vi.fn(async (font: EditorFontFamily) => {
      importedFamilies.splice(importedFamilies.indexOf(font), 1);
      listeners.forEach(listener => listener());
    }),
    search: async () => [],
    rememberRecentFamily: vi.fn()
  };
  return { library, listeners };
}

/** @param text - Button text. @param within - Active list row or overlay. @returns Exact match. */
function button(text: string, within: ParentNode = document): HTMLButtonElement {
  const target = Array.from(within.querySelectorAll("button")).find(node => node.textContent?.trim() === text);
  if (!target) throw new Error("Missing control: " + text);
  return target;
}

it("keeps same-name records separate through preview, import, confirmed removal and disposal", async () => {
  const { library, listeners } = createLibrary();
  await act(async () => root.render(createElement(StrictMode, null,
    createElement(EditorFontHub<EditorFontFamily>, { open: true, locale: "en", library, onOpenChange: vi.fn() }))));
  expect(listeners.size).toBe(1);
  const tabs = () => Array.from(document.querySelectorAll(".qk-font-hub__tab-label"), node =>
    (node.firstChild?.textContent ?? "") + (node.querySelector(".qk-badge__indicator")?.textContent ?? ""));
  expect(tabs()).toEqual(["Font library", "Added fonts0", "Font sources1"]);
  const rows = document.querySelectorAll(".qk-font-hub__font-card");
  expect(rows.length).toBe(2);
  await act(async () => button("Preview", rows[1]).click());
  expect(library.previewFamily).toHaveBeenCalledWith(alternate);
  const trigger = button("Hide preview", rows[1]);
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  expect(document.getElementById(trigger.getAttribute("aria-controls")!)).toBeTruthy();
  await act(async () => button("Add", rows[1]).click());
  expect(library.importFamily).toHaveBeenCalledWith(alternate, true);
  expect(tabs()[1]).toBe("Added fonts1");
  expect(button("✓ Available", rows[0]).disabled).toBe(true);
  expect(button("✓ Added",rows[1]).disabled).toBe(true);
  await act(async () => (document.querySelectorAll<HTMLElement>(".qk-font-hub__tab-label")[1]!).click());
  await act(async () => button("Remove", document.querySelector(".qk-font-hub__font-card")!).click());
  expect(library.removeFamily).not.toHaveBeenCalled();
  await act(async () => button("Remove", document.querySelector(".qk-popconfirm")!).click());
  expect(library.removeFamily).toHaveBeenCalledWith(alternate);
  await act(async () => root.render(null));
  expect(listeners.size).toBe(0);
});
