// @vitest-environment happy-dom
import { StrictMode, act, createRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { QuireKitSplitterHandle } from "@quirekit/ui/shared";
import { QuireLocaleProvider } from "../src/providers/context";
import { QuireListbox, QuireScrollArea, QuireSplitter, type QuireScrollAreaHandle } from "../src/navigation";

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

test("listbox groups follow DOM order, focus without scrolling and select once per activation", async () => {
  const items = choices.map((item, index) => ({ ...item, group: index % 2 ? "Even" : "Odd" }));
  const select = vi.fn();
  const change = vi.fn();
  await render(<QuireListbox label="Names" items={items} onSelect={select} onValueChange={change} />);
  const content = host.querySelector<HTMLElement>("[role=listbox]")!;
  const options = [...host.querySelectorAll<HTMLElement>("[role=option]")];
  expect(options.map(option => option.dataset.value)).toEqual(["a", "c", "b", "d"]);
  expect(document.getElementById(options[0]!.getAttribute("aria-describedby")!)?.textContent).toBe("First");
  const focus = vi.spyOn(content, "focus");
  await act(() => { options[1]!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })); });
  expect(focus.mock.calls[0]).toEqual([{ preventScroll: true }]);
  expect(change).not.toHaveBeenCalled();
  await act(() => options[1]!.click());
  expect(select).toHaveBeenCalledExactlyOnceWith("c");
  expect(change).toHaveBeenCalledExactlyOnceWith(["c"], { value: ["c"], items: [items[2]] });
  expect(options[1]!.getAttribute("aria-selected")).toBe("true");
  await press(content, "Enter", { isComposing: true });
  expect(select).toHaveBeenCalledTimes(1);
  const activate = await press(content, " ");
  expect(activate.defaultPrevented).toBe(true);
  expect(select).toHaveBeenCalledTimes(2);
  expect(select).toHaveBeenLastCalledWith("c");
});

test("grid loops by column, separates highlight from selection and filters disabled bulk additions", async () => {
  const highlight = vi.fn();
  const change = vi.fn();
  await render(<QuireListbox label="Names" items={choices} value={["d"]} onHighlightChange={highlight}
    columnCount={2} layout="grid" loopFocus onValueChange={change} />);
  const content = host.querySelector<HTMLElement>("[role=listbox]")!;
  await act(() => content.focus());
  await press(content, "ArrowDown");
  expect(highlight).toHaveBeenLastCalledWith("b", expect.objectContaining({ highlightedIndex: 1 }));
  expect(change).not.toHaveBeenCalled();
  await press(content, "Enter");
  expect(change).toHaveBeenCalledExactlyOnceWith(["b"], { value: ["b"], items: [choices[1]] });
  expect(host.querySelector('[data-value="d"]')?.getAttribute("aria-selected")).toBe("true");
  change.mockClear();
  const disabled = choices.map(item => ({ ...item, disabled: item.value === "b" }));
  await render(<QuireListbox label="Names" items={disabled} selectionMode="multiple" highlightedValue="b" onValueChange={change} />);
  await press(content, "Enter");
  expect(change).not.toHaveBeenCalled();
  await press(content, "a", { ctrlKey: true });
  expect(change).toHaveBeenCalledExactlyOnceWith(["a", "c", "d"], expect.objectContaining({ value: ["a", "c", "d"] }));
});

test("scroll events publish each position but update thumb geometry once per frame without rendering children", async () => {
  const frames = new Map<number, FrameRequestCallback>();
  let resize!: ResizeObserverCallback;
  const disconnect = vi.fn();
  vi.stubGlobal("ResizeObserver", class {
    /** @param callback - Native delivery of track measurements. */
    constructor(callback: ResizeObserverCallback) { resize = callback; }
    observe = vi.fn();
    disconnect = disconnect;
  });
  let id = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.set(++id, callback);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (key: number) => frames.delete(key));
  const ref = createRef<QuireScrollAreaHandle>();
  const report = vi.fn();
  const Child = vi.fn(() => <p>Body</p>);
  await render(<QuireScrollArea ref={ref} label="Reading" onScroll={report}><Child /></QuireScrollArea>);
  const handle = ref.current!;
  const viewport = handle.getViewportElement()!;
  expect(viewport.tabIndex).toBe(0);
  expect(viewport.getAttribute("role")).toBe("region");
  const bar = host.querySelector<HTMLElement>("[data-part=scrollbar]")!;
  const thumb = host.querySelector<HTMLElement>("[data-part=thumb]")!;
  Object.defineProperties(viewport, { scrollHeight: { value: 1000 }, clientHeight: { value: 200 } });
  resize([{ target: bar, contentRect: new DOMRect(0, 0, 8, 100), borderBoxSize: [], contentBoxSize: [],
    devicePixelContentBoxSize: [] }], {} as ResizeObserver);
  const renders = Child.mock.calls.length;
  for (const top of [100, 200, 400]) {
    viewport.scrollTop = top;
    viewport.dispatchEvent(new Event("scroll"));
  }
  expect(frames.size).toBe(1);
  frames.forEach(callback => callback(0));
  expect(report).toHaveBeenCalledTimes(3);
  expect(report).toHaveBeenLastCalledWith({ x: 0, y: 400 });
  expect(Child).toHaveBeenCalledTimes(renders);
  expect(thumb.style.height).toBe("20px");
  expect(thumb.style.transform).toBe("translate3d(0, 40px, 0)");
  const scroll = vi.spyOn(viewport, "scrollTo");
  handle.scrollToEdge("bottom");
  expect(scroll).toHaveBeenCalledWith({ top: 1000, behavior: "smooth" });
  await render(<QuireScrollArea ref={ref} axis="both" onScroll={report} />);
  expect(host.querySelectorAll("[data-part=scrollbar]")).toHaveLength(2);
  expect(viewport.firstElementChild?.getAttribute("style")).toContain("fit-content");
  await render(null);
  expect(handle.getViewportElement()).toBeNull();
  expect(disconnect).toHaveBeenCalled();
  viewport.dispatchEvent(new Event("scroll"));
  expect(report).toHaveBeenCalledTimes(3);
});

const panels = [
  { id: "body", label: "Document", minSize: 20, collapsible: true },
  { id: "panel", label: "Inspector", minSize: 20 }
];

test.each([
  ["horizontal", "vertical", "ArrowRight", "ArrowDown"],
  ["vertical", "horizontal", "ArrowDown", "ArrowRight"]
] as const)("splitter keeps keyboard resizing on its %s axis", async (orientation, separator, key, otherKey) => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 400, 400));
  const ref = createRef<QuireKitSplitterHandle>();
  const resize = vi.fn();
  /** @param props - Host availability. @returns Controlled panel sizes. */
  function Workspace(props: { disabled?: boolean }) {
    const [size, setSize] = useState([40, 60]);
    return <QuireSplitter {...props} ref={ref} label="Workspace" panels={panels} size={size} onSizeChange={setSize}
      orientation={orientation} keyboardResizeBy={5} onResize={resize} bordered={false} />;
  }
  await render(<Workspace />);
  const handle = host.querySelector<HTMLElement>("[role=separator]")!;
  expect(handle.getAttribute("aria-label")).toBe("Resize Document and Inspector");
  expect(handle.getAttribute("aria-orientation")).toBe(separator);
  const ids = handle.getAttribute("aria-controls")!.split(" ");
  expect(ids.map(id => document.getElementById(id)?.dataset.part)).toEqual(["panel", "panel"]);
  await act(() => handle.focus());
  await press(handle, otherKey);
  expect(ref.current!.getSizes()).toEqual([40, 60]);
  await press(handle, key);
  expect(ref.current!.getSizes()).toEqual([45, 55]);
  expect(resize).toHaveBeenLastCalledWith(expect.objectContaining({ sizes: [45, 55] }));
  expect(handle.getAttribute("aria-valuenow")).toBe("45");
  await render(<Workspace disabled />);
  await press(handle, key);
  expect(handle.tabIndex).toBe(-1);
  expect(ref.current!.getSizes()).toEqual([45, 55]);
});

test("splitter commands emit one event per transition, including initial collapse", async () => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 400, 400));
  const ref = createRef<QuireKitSplitterHandle>();
  const collapse = vi.fn();
  const expand = vi.fn();
  await render(<QuireSplitter ref={ref} label="Workspace" panels={panels} defaultSize={[40, 60]}
    onCollapse={collapse} onExpand={expand} />);
  await act(() => ref.current!.collapsePanel("body"));
  expect(ref.current!.getSizes()).toEqual([0, 100]);
  expect(collapse).toHaveBeenCalledExactlyOnceWith({ panelId: "body", size: 0 });
  await act(() => ref.current!.expandPanel("body"));
  expect(ref.current!.getSizes()).toEqual([40, 60]);
  expect(expand).toHaveBeenCalledExactlyOnceWith({ panelId: "body", size: 40 });
});
