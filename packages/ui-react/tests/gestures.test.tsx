// @vitest-environment happy-dom
import { StrictMode, act, createRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { QuireLocaleProvider } from "../src/providers/context";
import {
  QuireBlockHandle, QuireSelectionGesture, QuireSelectionHandles, QuireTableSizePicker, type QuireSelectionHandle
} from "../src/interaction";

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

/** @param tree - Interaction surface. @returns Completion of rendering. */
async function render(tree: ReactNode) {
  await act(() => root.render(<StrictMode><QuireLocaleProvider locale="en">{tree}</QuireLocaleProvider></StrictMode>));
}

/** @param element - Focused owner. @param key - Physical command. @param ctrlKey - Accelerated movement. @returns Completion after navigation. */
async function press(element: Element, key: string, ctrlKey = false) {
  await act(() => { element.dispatchEvent(new KeyboardEvent("keydown", { key, ctrlKey, bubbles: true, cancelable: true })); });
}

test("block handles keep their fixed geometry and forward native button actions", async () => {
  const activate = vi.fn();
  await render(<QuireBlockHandle badge="H2" tone="teal" icon="table" label="Heading" onClick={activate} aria-haspopup="menu" />);
  const button = host.querySelector("button")!;
  expect(button.style.width).toBe("42px");
  expect(button.style.height).toBe("24px");
  expect(button.style.borderRadius).toBe("6px");
  expect(button.getAttribute("aria-haspopup")).toBe("menu");
  expect(button.querySelector(".qk-block-handle__type")!.textContent).toBe("H2");
  expect(button.querySelector(".qk-block-handle__type svg")).toBeNull();
  button.click();
  expect(activate).toHaveBeenCalledTimes(1);
});

test("table picker keeps one tab stop and shares the active tuple with custom sizing", async () => {
  const select = vi.fn();
  const cancel = vi.fn();
  await render(<QuireTableSizePicker maxDimension={4} labels={{
    title: "Insert table", custom: "Custom", rows: "Rows", columns: "Columns", back: "Back", submit: "Insert",
    size: ({ rowCount, columnCount }) => rowCount + " × " + columnCount
  }} onSelect={select} onCancel={cancel} />);
  expect(host.querySelectorAll("[role=gridcell]")).toHaveLength(16);
  expect(document.activeElement!.getAttribute("aria-label")).toBe("2 × 2");
  await press(document.activeElement!, "End", true);
  expect(document.activeElement!.getAttribute("aria-label")).toBe("4 × 4");
  expect(host.querySelectorAll('[role=gridcell][tabindex="0"]')).toHaveLength(1);
  expect(host.querySelectorAll("[data-highlighted]")).toHaveLength(16);
  await press(document.activeElement!, "ArrowLeft");
  await act(() => (document.activeElement as HTMLButtonElement).click());
  expect(select).toHaveBeenCalledExactlyOnceWith({ rowCount: 4, columnCount: 3 });
  await act(() => host.querySelector<HTMLButtonElement>(".qk-table-size-picker > button")!.click());
  expect(host.querySelectorAll("[role=gridcell]")).toHaveLength(16);
  expect(document.activeElement).toBe(host.querySelector("input"));
  expect([...host.querySelectorAll("input")].map(field => field.value)).toEqual(["4", "3"]);
  await act(() => host.querySelector<HTMLButtonElement>(".qk-table-size-picker__actions button")!.click());
  expect(document.activeElement!.getAttribute("aria-label")).toBe("4 × 3");
  await press(document.activeElement!, "Escape");
  expect(cancel).toHaveBeenCalledTimes(1);
});

test("selection handles preserve the focused DOM node across projections and route nudges to the current host", async () => {
  const first = vi.fn();
  const next = vi.fn();
  await render(<QuireSelectionHandles selection={{ type: "caret", caret: { x: 20, y: 12, height: 18 } }} onNudge={first} />);
  const button = host.querySelector<HTMLButtonElement>('button[aria-label]')!;
  expect(button).toBeTruthy();
  button.focus();
  await press(button, "ArrowRight");
  expect(first).toHaveBeenCalledExactlyOnceWith({ handle: "caret", direction: "right", accelerated: false });
  await render(<QuireSelectionHandles selection={{ type: "caret", caret: { x: 26, y: 12, height: 18 } }} onNudge={next} />);
  expect(document.activeElement).toBe(button);
  await act(() => { button.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", shiftKey: true, bubbles: true })); });
  expect(next).toHaveBeenCalledExactlyOnceWith({ handle: "caret", direction: "left", accelerated: true });
  expect(first).toHaveBeenCalledTimes(1);
  await render(null);
  expect(button.isConnected).toBe(false);
});

test("a recognized hold survives parent renders, supports explicit cancellation and ignores nested buttons", async () => {
  const start = vi.fn();
  const complete = vi.fn();
  const cancel = vi.fn();
  const ref = createRef<QuireSelectionHandle>();
  /** @returns Current interaction surface. */
  function surface() {
    return <QuireSelectionGesture ref={ref} pointerTypes={["mouse"]} longPressDelay={1}
      onLongPressStart={start} onSelectionComplete={complete} onCancel={cancel}>
      <span>Target</span><button>Ignored</button>
    </QuireSelectionGesture>;
  }
  await render(surface());
  /** @param target - The initial event target. */
  function down(target: Element): void {
    target.dispatchEvent(new PointerEvent("pointerdown", { isPrimary: true, pointerId: 4, button: 0,
      clientX: 18, clientY: 12, pointerType: "mouse", bubbles: true, composed: true }));
  }
  down(host.querySelector("button")!);
  await new Promise(resolve => setTimeout(resolve, 8));
  expect(start).not.toHaveBeenCalled();
  down(host.querySelector("span")!);
  await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(1));
  await render(surface());
  ref.current!.cancel();
  expect(cancel).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ reason: "cancel", pointerId: 4 }));
  expect(complete).not.toHaveBeenCalled();
});
