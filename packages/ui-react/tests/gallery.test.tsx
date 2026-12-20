// @vitest-environment happy-dom
import { StrictMode, act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { QuireLocaleProvider } from "../src/providers/context";
import { QuireCandidateList, QuirePresetGallery, QuireEmojiPicker } from "../src/gallery";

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
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** @param tree - Components to mount. @returns Completion after a strict-mode render. */
async function render(tree: ReactNode) {
  await act(() => root.render(<StrictMode><QuireLocaleProvider locale="en">{tree}</QuireLocaleProvider></StrictMode>));
}

/** @param element - Active focus owner. @param key - Key value. @param options - Input modifiers. @returns Dispatched event. */
async function press(element: HTMLElement, key: string, options: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key, ...options });
  await act(() => { element.dispatchEvent(event); });
  return event;
}

const choices = [
  { value: "a", label: "Alpha", description: "First" }, { value: "b", label: "Beta" },
  { value: "c", label: "Charlie" }, { value: "d", label: "Delta" }
];

test("candidate lists keep focus on the owning input and never activate unavailable choices", async () => {
  const select = vi.fn();
  await render(<><input aria-controls="candidates" aria-activedescendant="candidates-item-1" />
    <QuireCandidateList id="candidates" label="People" activeKey="b" items={[
      { key: "a", label: "Amy", disabled: true }, { key: "b", label: "Beth", description: "Reviewer" }
    ]} onSelect={select} /></>);
  const input = host.querySelector("input")!;
  input.focus();
  const options = host.querySelectorAll<HTMLElement>("[role=option]");
  expect(options[1]!.id).toBe(input.getAttribute("aria-activedescendant"));
  expect(options[1]!.getAttribute("aria-selected")).toBe("true");
  expect(options[0]!.getAttribute("aria-disabled")).toBe("true");
  for (const option of options) {
    const down = new PointerEvent("pointerdown", { bubbles: true, cancelable: true });
    option.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    option.click();
  }
  expect(select).toHaveBeenCalledExactlyOnceWith("b");
  expect(document.activeElement).toBe(input);
});

test("only enabled action cards opt into dragging without selecting a preset", async () => {
  const drag = vi.fn();
  const select = vi.fn();
  const props = {
    label: "Charts", items: [{ value: "a", label: "Alpha" }, { value: "b", label: "Beta", disabled: true }],
    onItemDragstart: drag, onSelect: select, renderActions: () => <button>Remove</button>
  };
  await render(<QuirePresetGallery {...props} />);
  expect(host.querySelector("[draggable=true]")).toBeNull();
  await render(<QuirePresetGallery {...props} itemDraggable />);
  const cards = host.querySelectorAll<HTMLButtonElement>(".qk-preset-gallery__select");
  expect(host.querySelectorAll("[draggable=true]")).toHaveLength(1);
  expect(cards[0]!.getAttribute("draggable")).toBe("true");
  const event = new Event("dragstart", { bubbles: true });
  await act(() => {
    cards[0]!.dispatchEvent(event);
    cards[1]!.dispatchEvent(new Event("dragstart", { bubbles: true }));
  });
  expect(drag).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ nativeEvent: event }), "a");
  expect(select).not.toHaveBeenCalled();
  await render(<QuirePresetGallery {...props} itemDraggable disabled />);
  expect(host.querySelector("[draggable=true]")).toBeNull();
});

test("reserving empty gallery columns leaves the actual options untouched", async () => {
  const items = choices.slice(0, 2);
  await render(<QuirePresetGallery label="Charts" items={items} maxColumns={3} />);
  const gallery = host.querySelector<HTMLElement>(".qk-preset-gallery")!;
  expect(gallery.style.getPropertyValue("--qk-preset-gallery-repeat")).toBe("");
  await render(<QuirePresetGallery label="Charts" items={items} maxColumns={3} reserveColumns />);
  expect(gallery.style.getPropertyValue("--qk-preset-gallery-repeat")).toBe("auto-fill");
  expect(host.querySelectorAll('[role="option"]')).toHaveLength(2);
});

test("the measured column count drives navigation independently from preview selection", async () => {
  let resize!: ResizeObserverCallback;
  vi.stubGlobal("ResizeObserver", class {
    /** @param callback - Delivery of measured grid geometry. */
    constructor(callback: ResizeObserverCallback) { resize = callback; }
    observe = vi.fn();
    disconnect = vi.fn();
  });
  const highlight = vi.fn(), change = vi.fn(), select = vi.fn();
  await render(<QuirePresetGallery label="Formats" items={choices} defaultValue="a" onHighlightChange={highlight}
    onValueChange={change} onSelect={select} renderPreview={({ item, selected }) => selected && item.label + " selected"} />);
  const grid = host.querySelector<HTMLElement>("[role=listbox]")!;
  grid.style.gridTemplateColumns = "120px 120px 0px";
  await act(() => resize([], {} as ResizeObserver));
  await act(() => grid.focus());
  await press(grid, "ArrowDown");
  expect(highlight).toHaveBeenLastCalledWith("c");
  expect(change).not.toHaveBeenCalled();
  expect(grid.textContent).toContain("Alpha selected");
  await press(grid, "Enter", { isComposing: true });
  expect(select).not.toHaveBeenCalled();
  await press(grid, "Enter");
  await press(grid, " ");
  expect(select.mock.calls).toEqual([["c"], ["c"]]);
  expect(change).toHaveBeenCalledExactlyOnceWith("c");
  expect(grid.textContent).toContain("Charlie selected");
});

test("management cards keep actions outside selection and navigate enabled buttons", async () => {
  const highlight = vi.fn(), select = vi.fn(), edit = vi.fn();
  const items = choices.map(item => ({ ...item, disabled: item.value === "b" }));
  await render(<QuirePresetGallery label="Formats" items={items} value="a" onHighlightChange={highlight}
    onSelect={select} renderActions={({ item, disabled }) =>
      <button disabled={disabled} onClick={() => edit(item.value)}>Edit {item.label}</button>} />);
  const cards = host.querySelectorAll<HTMLButtonElement>(".qk-preset-gallery__select");
  expect(cards[0]!.querySelector("button")).toBeNull();
  await act(() => cards[0]!.focus());
  await press(cards[0]!, "ArrowRight");
  expect(document.activeElement).toBe(cards[2]);
  expect(highlight).toHaveBeenLastCalledWith("c");
  await press(cards[2]!, "End");
  expect(document.activeElement).toBe(cards[3]);
  expect((await press(cards[3]!, "Enter", { repeat: true })).defaultPrevented).toBe(true);
  const action = host.querySelector<HTMLButtonElement>(".qk-preset-gallery__actions button")!;
  action.click();
  expect(edit).toHaveBeenCalledExactlyOnceWith("a");
  expect(select).not.toHaveBeenCalled();
  await act(() => cards[2]!.click());
  expect(select).toHaveBeenCalledExactlyOnceWith("c");
  expect(cards[0]!.getAttribute("aria-pressed")).toBe("true");
});

/** @param query - Native search text. @returns Completion of the rendered result list. */
async function search(query: string) {
  const field = host.querySelector("input")!;
  await act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, query);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

test("emoji search deduplicates sections, keeps exact Unicode and allows repeated insertions", async () => {
  const select = vi.fn(), change = vi.fn(), keydown = vi.fn();
  const glyph = "🧑‍💻";
  const items = [
    { value: glyph, label: "Developer", group: "faces", keywords: ["programming"] },
    { value: "☕", label: "Coffee", group: "food" }
  ];
  await render(<div onKeyDown={keydown}><QuireEmojiPicker autoFocus items={items} onSelect={select}
    onValueChange={change} common={[glyph]} recent={[glyph, glyph, "unknown"]} /></div>);
  const input = host.querySelector("input")!;
  expect(document.activeElement).toBe(input);
  expect(host.querySelectorAll(".qk-scroll-area__viewport")).toHaveLength(1);
  expect(host.querySelectorAll("[data-emoji-section]")).toHaveLength(4);
  expect(host.querySelectorAll("[data-emoji-section=recent] [role=option]")).toHaveLength(1);
  await press(input, "ArrowLeft");
  expect(keydown).not.toHaveBeenCalled();
  await search("programming");
  expect(host.querySelectorAll("[role=option]")).toHaveLength(1);
  const choice = host.querySelector<HTMLElement>("[role=option]")!;
  await act(() => choice.click());
  await act(() => choice.click());
  expect(select.mock.calls).toEqual([[items[0]], [items[0]]]);
  expect(change.mock.calls).toEqual([[glyph], [glyph]]);
  await search("missing");
  expect(host.textContent).toContain("No matching emoji");
  await act(() => host.querySelector<HTMLButtonElement>('[data-emoji-category="category:food"]')!.click());
  expect(input.value).toBe("");
  expect(host.querySelectorAll('[role=option][aria-selected="true"]')).toHaveLength(3);
});

test("disabled emoji choices and categories keep a controlled value", async () => {
  const select = vi.fn();
  await render(<QuireEmojiPicker disabled common={[]} value="💡" onSelect={select}
    items={[{ value: "💡", label: "Idea", group: "other" }]} />);
  expect(host.querySelector("input")!.disabled).toBe(true);
  await act(() => host.querySelector<HTMLElement>("[role=option]")!.click());
  expect(host.querySelector("[data-emoji-category]")!.getAttribute("aria-disabled")).toBe("true");
  expect(select).not.toHaveBeenCalled();
});

test("controlled icons acknowledge every activation and reject disabled or cancelled requests", async () => {
  const select = vi.fn(), change = vi.fn();
  const items = choices.map(item => ({ ...item, disabled: item.value === "c" }));
  await render(<QuirePresetGallery presentation="icons" items={items} label="Symbols"
    value="a" highlightedValue="b" onSelect={select} onValueChange={change} />);
  const options = host.querySelectorAll<HTMLElement>("[role=option]");
  const grid = host.querySelector<HTMLElement>("[role=listbox]")!;
  await act(() => options[0]!.click());
  expect(select).toHaveBeenCalledExactlyOnceWith("a");
  expect(change).not.toHaveBeenCalled();
  select.mockClear();
  const cancelled = new MouseEvent("click", { bubbles: true, cancelable: true });
  cancelled.preventDefault();
  await act(() => {
    options[2]!.click();
    options[1]!.dispatchEvent(cancelled);
    options[1]!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 2 }));
  });
  expect(select).not.toHaveBeenCalled();
  expect(change).not.toHaveBeenCalled();
  await press(grid, "Enter");
  expect(select).toHaveBeenCalledExactlyOnceWith("b");
  expect(change).toHaveBeenCalledExactlyOnceWith("b");
  expect(options[0]!.getAttribute("aria-selected")).toBe("true");
  expect(options[1]!.getAttribute("aria-selected")).toBe("false");
});
