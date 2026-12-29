// @vitest-environment happy-dom
import { StrictMode, act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EditorUIShapeGallery } from "./gallery";
import { EditorUIColorMenu } from "./color";

const host = document.createElement("div");
let root: ReturnType<typeof createRoot>;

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

it("previews only offered shapes and clears exactly once when leaving or closing", async () => {
  const highlight = vi.fn(), select = vi.fn();
  await act(async () => root.render(createElement(StrictMode, null,
    createElement(EditorUIShapeGallery, { label: "Insert", locale: "en", presets: ["heart"], onSelect: select, onHighlight: highlight })
  )));
  const gallery = host.querySelector("section.qk-editor-shape-gallery");
  expect(gallery?.getAttribute("aria-label")).toBe("Insert");
  const shape = gallery!.querySelector<HTMLElement>('[data-shape-category] [role="option"][data-value="heart"]')!;
  expect(shape.querySelector("svg")?.getAttribute("width")).toBe("18");
  /** Repeated pointer events within a single option must coalesce. */
  function over(): void {
    shape.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
  }
  await act(async () => { over(); over(); });
  expect(highlight.mock.calls).toEqual([["heart"]]);
  await act(async () => {
    shape.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: host }));
    over();
  });
  await act(async () => root.render(null));
  expect(highlight.mock.calls).toEqual([["heart"], [null], ["heart"], [null]]);
  expect(select).not.toHaveBeenCalled();
});

it("keeps palette navigation inside its menu but lets Escape reach the owner", async () => {
  const key = vi.fn();
  await act(async () => root.render(createElement("div", { onKeyDown: (event: React.KeyboardEvent) => key(event.key) },
    createElement(EditorUIColorMenu, { color: "#123456", resetActive: false, resetLabel: "Reset",
      applyLabel: "Apply", showMore: true, onCommit: vi.fn() })
  )));
  const surface = host.querySelector(".qk-color-picker__palette.qk-layout-color-menu");
  expect(surface).not.toBeNull();
  expect(surface!.contains(document.activeElement)).toBe(true);
  await act(async () => {
    for (const name of ["ArrowDown", "Escape"]) document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));
  });
  expect(key.mock.calls).toEqual([["Escape"]]);
});
