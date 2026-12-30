// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { bindClassicSidebarResize, classicSidebarWidths } from "./resize";

/** @param center - Width of the document column. @returns Mounted root, sidebar, divider and storage. */
function mount(center = 1000) {
  document.body.innerHTML = `<div class="qk-classic-editor"><div class="body"><aside class="qk-classic-editor__sidebar--left"></aside><div class="grip"></div><main class="qk-classic-editor__center"></main></div></div>`;
  const root = document.querySelector<HTMLElement>(".qk-classic-editor")!;
  const sidebar = root.querySelector<HTMLElement>("aside")!;
  const main = root.querySelector<HTMLElement>("main")!;
  const grip = root.querySelector<HTMLElement>(".grip")!;
  /** @returns The width the sidebar shows, from its variable or the default. */
  const width = () => parseFloat(root.style.getPropertyValue("--qk-classic-left-sidebar-width")) || classicSidebarWidths.default;
  sidebar.getBoundingClientRect = () => ({ width: width() }) as DOMRect;
  main.getBoundingClientRect = () => ({ width: center - width() }) as DOMRect;
  const values = new Map<string, string>();
  const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value), removeItem: (key: string) => void values.delete(key) };
  return { root, grip, width, storage, values };
}

/** @param grip - Divider. @param key - Key to press. @param shiftKey - Whether Shift is held. */
const press = (grip: HTMLElement, key: string, shiftKey = false) => grip.dispatchEvent(new KeyboardEvent("keydown", { key, shiftKey, bubbles: true }));

afterEach(() => { document.body.innerHTML = ""; });

describe("outline width", () => {
  it("stays within its bounds and leaves the document its room", () => {
    const { root, grip, width, storage } = mount(800);
    const release = bindClassicSidebarResize(grip, { root, storage, sidebar: () => root.querySelector("aside") });
    press(grip, "ArrowLeft", true);
    expect(width()).toBe(196);
    press(grip, "Home");
    expect(width()).toBe(classicSidebarWidths.min);
    press(grip, "End");
    // An 800px column keeps 360 for the document, so the outline stops at 440, short of 480.
    expect(width()).toBe(440);
    release();
    const wide = mount(1600);
    bindClassicSidebarResize(wide.grip, { root: wide.root, storage: wide.storage, sidebar: () => wide.root.querySelector("aside") });
    press(wide.grip, "End");
    expect(wide.width()).toBe(classicSidebarWidths.max);
  });

  it("remembers the chosen width for the next visit and forgets it on reset", () => {
    const first = mount();
    const release = bindClassicSidebarResize(first.grip, { root: first.root, storage: first.storage, sidebar: () => first.root.querySelector("aside") });
    press(first.grip, "ArrowRight", true);
    press(first.grip, "ArrowRight");
    expect(first.width()).toBe(286);
    expect(first.values.get("quirekit.classic-editor.outline-width")).toBe("286");
    release();

    const next = mount();
    next.values.set("quirekit.classic-editor.outline-width", "286");
    bindClassicSidebarResize(next.grip, { root: next.root, storage: next.storage, sidebar: () => next.root.querySelector("aside") });
    expect(next.width()).toBe(286);
    next.grip.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(next.width()).toBe(classicSidebarWidths.default);
    expect(next.values.size).toBe(0);
  });

  it("ignores a stored width outside its bounds", () => {
    const { root, grip, width, storage, values } = mount();
    values.set("quirekit.classic-editor.outline-width", "9000");
    bindClassicSidebarResize(grip, { root, storage, sidebar: () => root.querySelector("aside") });
    expect(width()).toBe(classicSidebarWidths.max);
  });
});
