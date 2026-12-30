// @vitest-environment happy-dom
import { StrictMode, act, createRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { QuireLocaleProvider } from "../src/providers/context";
import type { StepsActions } from "@quirekit/ui/shared";
import { QuireAccordion, QuireClipboard, QuireCollapsible, QuirePagination, QuireSteps, QuireTabs } from "../src/navigation";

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
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** @param tree - Component tree under test. @returns The rendered strict-mode tree. */
async function render(tree: ReactNode) {
  await act(() => root.render(<StrictMode><QuireLocaleProvider locale="en">{tree}</QuireLocaleProvider></StrictMode>));
}

const items = [
  { value: "one", label: "One", title: "One", disabled: true },
  { value: "two", label: "Two", title: "Two", description: "Details" },
  { value: "three", label: "Three", title: "Three" }
];

test("tabs skip disabled defaults, keep panel targets stable and preserve visited drafts", async () => {
  const change = vi.fn();
  await render(<QuireTabs label="Source" items={items} onValueChange={change} lazyMount contentPadding="none"
    renderContent={item => <input defaultValue={item.label} />} />);
  const tabs = host.querySelectorAll<HTMLButtonElement>("[role=tab]");
  expect(tabs[1]!.getAttribute("aria-selected")).toBe("true");
  expect(host.querySelectorAll("input")).toHaveLength(1);
  const draft = host.querySelector("input")!;
  draft.value = "Edited";
  const panel = host.querySelectorAll<HTMLElement>("[role=tabpanel]")[2]!;
  expect(panel.dataset.padding).toBe("none");
  await act(() => tabs[2]!.click());
  expect(change).toHaveBeenCalledExactlyOnceWith("three");
  expect(panel.id).toBe(tabs[2]!.getAttribute("aria-controls"));
  expect(panel.querySelector("input")?.value).toBe("Three");
  await act(() => tabs[1]!.click());
  expect(draft.isConnected).toBe(true);
  expect(draft.value).toBe("Edited");
});

test("controlled tabs wait for acceptance and expose the host's external panel", async () => {
  const change = vi.fn();
  await render(<QuireTabs label="Source" items={items} value="three" onValueChange={change} unmountOnExit
    renderContent={item => <input defaultValue={item.label} />} />);
  await act(() => host.querySelectorAll<HTMLButtonElement>("[role=tab]")[1]!.click());
  expect(change).toHaveBeenCalledExactlyOnceWith("two");
  expect([...host.querySelectorAll("input")].map(input => input.value)).toEqual(["Three"]);
  await render(<QuireTabs label="Source" items={[{ value: "one", label: "Layout", panelId: "view" }]} renderPanels={false} />);
  expect(host.querySelector("[role=tab]")?.getAttribute("aria-controls")).toBe("view");
  expect(host.querySelector("[role=tabpanel]")).toBeNull();
});

test("accordion slots receive actual expansion with independent multiple and disabled items", async () => {
  const change = vi.fn();
  await render(<QuireAccordion role="list" label="Topics" items={items} defaultValue={["two"]} multiple collapsible variant="plain"
    onValueChange={change} renderIndicator={(_, expanded) => expanded ? "open" : "closed"} />);
  expect(host.querySelectorAll('[role="list"] [role="listitem"]')).toHaveLength(items.length);
  const triggers = host.querySelectorAll("button");
  expect(triggers[1]!.textContent).toContain("open");
  await act(() => triggers[0]!.click());
  await act(() => { triggers[2]!.focus(); triggers[2]!.click(); });
  expect(change).toHaveBeenCalledExactlyOnceWith(["two", "three"]);
  expect(triggers[2]!.textContent).toContain("open");
  await act(() => { triggers[1]!.focus(); triggers[1]!.click(); });
  expect(change).toHaveBeenLastCalledWith(["three"]);
});

test("collapsing externally restores focus to its own trigger without scrolling", async () => {
  const change = vi.fn();
  /** @param open - Host state. @returns A detail field inside a disclosure. */
  function scene(open: boolean) {
    return <QuireCollapsible title="More" open={open} onOpenChange={change} unmountOnExit>
      <input />
    </QuireCollapsible>;
  }
  await render(scene(true));
  const button = host.querySelector("button")!;
  host.querySelector("input")!.focus();
  await render(scene(false));
  expect(document.activeElement).toBe(button);
  expect(change).not.toHaveBeenCalled();
  await act(() => button.click());
  expect(change).toHaveBeenCalledExactlyOnceWith(true);
});

test("text clipboard keeps the value next to the icon unless a standalone treatment is requested", async () => {
  await render(<QuireClipboard mode="text" value="QK-123" />);
  expect(host.querySelector(".qk-clipboard__text")?.textContent).toBe("QK-123");
  expect(host.querySelector(".qk-icon-button--inline")).toBeTruthy();
  await render(<QuireClipboard mode="text" value="QK-123" variant="outline" />);
  expect(host.querySelector(".qk-clipboard__trigger")?.getAttribute("data-variant")).toBe("outline");
  expect(host.querySelector(".qk-icon-button--inline")).toBeNull();
});

test("inline clipboard uses an icon button in the text flow, with a stable name and focus", async () => {
  const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  await render(<p>QK-123 <QuireClipboard mode="inline" target="ID" value="QK-123" /></p>);
  const copy = host.querySelector("button")!;
  expect(host.querySelector("p > span")).toBeTruthy();
  expect(host.querySelector("div, input, .qk-clipboard__text")).toBeNull();
  expect(host.querySelectorAll("button")).toHaveLength(1);
  expect(copy.classList.contains("qk-icon-button--inline")).toBe(true);
  expect(copy.getAttribute("aria-label")).toBe("Copy ID");
  copy.focus();
  await act(async () => { copy.click(); });
  expect(write).toHaveBeenCalledExactlyOnceWith("QK-123");
  expect(document.activeElement).toBe(copy);
  expect(copy.hasAttribute("data-copied")).toBe(true);
});

test("clipboard writes require activation and confirmation, and never steal pending focus", async () => {
  vi.useFakeTimers();
  let finish!: () => void;
  const write = vi.spyOn(navigator.clipboard, "writeText").mockReturnValue(new Promise(resolve => { finish = resolve; }));
  const read = vi.fn(() => "expensive");
  const change = vi.fn();
  await render(<QuireClipboard value="" getValue={read} mode="icon" timeout={500} onStatusChange={change}
    renderControl={({ copy, disabled, copying, copied }) =>
      <button disabled={disabled} aria-disabled={copying} onClick={copy}>{copied ? "Done" : "Copy"}</button>} />);
  expect(read).not.toHaveBeenCalled();
  expect(host.querySelectorAll("button")).toHaveLength(1);
  const button = host.querySelector("button")!;
  await act(() => { button.focus(); button.click(); button.click(); });
  expect(write).toHaveBeenCalledExactlyOnceWith("expensive");
  expect(read).toHaveBeenCalledTimes(1);
  expect(button.getAttribute("aria-disabled")).toBe("true");
  expect(change).not.toHaveBeenCalled();
  await act(() => finish());
  expect(change).toHaveBeenCalledExactlyOnceWith({ copied: true });
  expect(document.activeElement).toBe(button);
  expect(button.textContent).toBe("Done");
  await act(() => vi.advanceTimersByTimeAsync(500).then(() => {}));
  expect(button.textContent).toBe("Copy");
});

test("clipboard rejects stale results, announces errors and permits retries", async () => {
  let finish!: () => void;
  const failure = new Error("Denied");
  vi.spyOn(navigator.clipboard, "writeText").mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
    .mockRejectedValueOnce(failure).mockResolvedValueOnce();
  const success = vi.fn();
  const error = vi.fn();
  /** @param value - Current source. @returns Selectable clipboard text. */
  function field(value: string) {
    return <QuireClipboard value={value} label="Source" onStatusChange={success} onCopyError={error} />;
  }
  await render(field("First"));
  const button = host.querySelector("button")!;
  const input = host.querySelector("input")!;
  expect(host.querySelector("label")?.htmlFor).toBe(input.id);
  input.focus();
  expect(input.selectionEnd).toBe(5);
  await act(() => button.click());
  await render(field("Second"));
  await act(() => finish());
  expect(success).not.toHaveBeenCalled();
  await act(() => button.click());
  expect(error).toHaveBeenCalledExactlyOnceWith({ value: "Second", error: failure });
  const live = host.querySelector("[role=status]")!;
  expect(button.getAttribute("aria-describedby")).toBe(live.id);
  expect(live.textContent).toContain("Copy failed");
  await act(() => button.click());
  expect(success).toHaveBeenCalledExactlyOnceWith({ copied: true });
  expect(button.hasAttribute("aria-describedby")).toBe(false);
  expect(button.getAttribute("aria-label")).toBe("Copied Source");
});

test("linear steps delegate validity to Ark and preserve drafts when navigating backwards", async () => {
  const ref = createRef<StepsActions>();
  const complete = vi.fn();
  const invalid = vi.fn();
  let valid = false;
  await render(<QuireSteps ref={ref} items={[{ key: "name", title: "Name" }, { key: "review", title: "Review" }]}
    label="Publish" isStepValid={() => valid} onInvalid={invalid} onComplete={complete}
    renderContent={({ item }) => <input defaultValue={item.title} />}
    renderActions={actions => <button onClick={actions.next}>Next</button>} />);
  const titles = host.querySelectorAll<HTMLButtonElement>(".qk-steps__trigger");
  expect(titles[1]!.disabled).toBe(true);
  expect(titles[0]!.hasAttribute("aria-selected")).toBe(false);
  expect(host.querySelector("ol")!.hasAttribute("aria-owns")).toBe(false);
  const draft = host.querySelector("input")!;
  draft.value = "Draft";
  await act(() => ref.current!.goTo(1));
  expect(ref.current!.index).toBe(0);
  await act(() => ref.current!.next());
  expect(invalid).toHaveBeenCalledExactlyOnceWith(0);
  valid = true;
  await act(() => host.querySelector<HTMLButtonElement>(".qk-steps__actions button")!.click());
  expect(titles[1]!.getAttribute("aria-current")).toBe("step");
  expect(draft.closest<HTMLElement>("[role=region]")?.hidden).toBe(true);
  await act(() => ref.current!.next());
  expect(complete).toHaveBeenCalledTimes(1);
  expect(ref.current!.completed).toBe(true);
  await act(() => titles[0]!.click());
  expect(ref.current!.index).toBe(0);
  expect(host.querySelector("input")!.value).toBe("Draft");
});

test("steps wait for accepted completion and never skip a disabled target", async () => {
  const ref = createRef<StepsActions>();
  const change = vi.fn();
  const complete = vi.fn();
  const sequence = [{ key: "one", title: "One" }, { key: "two", title: "Two", disabled: true }];
  /** @param value - Host position. @returns A host-controlled process. */
  function scene(value: number) {
    return <QuireSteps label="Draft" ref={ref} value={value} items={sequence} onValueChange={change} onComplete={complete} />;
  }
  await render(scene(-3));
  expect(ref.current!.canNext).toBe(false);
  await act(() => ref.current!.next());
  expect(change).not.toHaveBeenCalled();
  await render(scene(1));
  await act(() => ref.current!.next());
  expect(change).toHaveBeenCalledExactlyOnceWith(2);
  expect(complete).not.toHaveBeenCalled();
  await render(scene(7));
  expect(complete).toHaveBeenCalledTimes(1);
  await render(<QuireSteps label="Draft" ref={ref} items={[]} />);
  expect(host.textContent).toContain("No steps");
  expect(ref.current!.completed).toBe(false);
});

test("pagination keeps drafts local during composition and clamps committed page changes", async () => {
  const change = vi.fn();
  await render(<QuirePagination count={248} label="Orders" defaultPage={2} onPageChange={change}
    layout={["first", "previous", "pages", "next", "last", "range", "summary", "pageSize", "jumper", "jumper"]} />);
  expect(host.querySelector("nav")?.getAttribute("aria-label")).toBe("Orders");
  expect(host.querySelectorAll('[aria-label="Orders page number"]')).toHaveLength(1);
  expect(host.textContent).toContain("248 items");
  expect(host.textContent).toContain("11–20");
  expect(host.textContent).toContain("10 / page");
  const input = host.querySelector<HTMLInputElement>('[aria-label="Orders page number"]')!;
  /** @param draft - Raw user input. @returns Completion after native input dispatch. */
  async function type(draft: string) {
    await act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, draft);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }
  /** @param key - Confirmation or cancellation. @param isComposing - Whether the IME owns this key. @returns Completion after key handling. */
  async function keydown(key: string, isComposing = false) {
    await act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key, isComposing, bubbles: true, cancelable: true })); });
  }
  await type("3");
  await keydown("Enter", true);
  expect(change).not.toHaveBeenCalled();
  await keydown("Escape");
  expect(input.value).toBe("2");
  await type("2.5");
  await keydown("Enter");
  expect(input.value).toBe("2");
  await type("400");
  await keydown("Enter");
  expect(change).toHaveBeenCalledExactlyOnceWith(25, { page: 25, pageSize: 10 });
  expect(input.value).toBe("25");
  expect(host.querySelector<HTMLButtonElement>('[aria-label="Next page"]')?.disabled).toBe(true);
});

test("pagination announces custom units for previous and next", async () => {
  await render(<QuirePagination count={3} pageSize={1} previousLabel="Previous sheet" nextLabel="Next sheet" />);
  expect(host.querySelector('[aria-label="Previous sheet"]')?.hasAttribute("disabled")).toBe(true);
  expect(host.querySelector('[aria-label="Next sheet"]')).not.toBeNull();
});

test("reveals an external task switch without scrolling the page or another tab list", async () => {
  host.style.overflowX="auto";
  const tasks = [{value:"master",label:"Slide Master",panelId:"ribbon"},{value:"view",label:"View",panelId:"ribbon"}];
  await render(<QuireTabs label="Tasks" items={tasks} value="master" renderPanels={false}/>);
  Object.defineProperties(host,{clientWidth:{value:200},scrollWidth:{value:340}});
  host.getBoundingClientRect = () => new DOMRect(10,25,200,40);
  host.querySelectorAll<HTMLButtonElement>('[role="tab"]')[1]!.getBoundingClientRect = () => new DOMRect(200,25,60,40);
  host.scrollTop=11;
  await render(<QuireTabs label="Tasks" items={tasks} value="view" renderPanels={false}/>);
  await new Promise(resolve => setTimeout(resolve,0));
  expect(host.scrollLeft).toBe(50);
  expect(host.scrollTop).toBe(11);
});

test("closes tabs from the button, middle click and Delete, then selects the neighbour", async () => {
  const closed: string[] = [];
  function Files() {
    const [open, setOpen] = useState(["a", "b", "c", "d"].map(value => ({ value, label: value.toUpperCase(), closable: value !== "d" })));
    const [value, setValue] = useState("b");
    return <QuireTabs label="Files" items={open} value={value} onValueChange={setValue} renderPanels={false}
      onClose={id => { closed.push(id); setOpen(list => list.filter(item => item.value !== id)); }} />;
  }
  const tab = (label: string) => [...host.querySelectorAll<HTMLElement>('[role="tab"]')].find(node => node.textContent === label)!;
  const selected = () => host.querySelector('[role="tab"][aria-selected="true"]')?.textContent;
  await render(<Files />);
  expect(host.querySelectorAll(".qk-tabs__close")).toHaveLength(3);
  await act(async () => { tab("B").focus(); });
  await act(async () => { tab("B").dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true })); });
  expect(selected()).toBe("C");
  expect(document.activeElement).toBe(tab("C"));
  await act(async () => { host.querySelector<HTMLElement>('[aria-label="Close A"]')!.click(); });
  expect(selected()).toBe("C");
  await act(async () => { tab("C").parentElement!.dispatchEvent(new MouseEvent("auxclick", { button: 1, bubbles: true })); });
  expect(selected()).toBe("D");
  expect(closed).toEqual(["b", "a", "c"]);
});
