// @vitest-environment happy-dom
import { StrictMode, act, createRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { QuireButton, QuireSelect, QuireToolbar, QuireToolbarAction, QuireToolbarToggle, useQuireNarrowLayout } from "../src";

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

/** @param tree - Controls mounted with double effect setup and cleanup. @returns Completion of the DOM commit. */
async function render(tree: ReactNode) {
  await act(() => root.render(<StrictMode>{tree}</StrictMode>));
}

test("compact layout tracks the host across replacements, hidden widths and breakpoint changes", async () => {
  /** @param props - Container and inclusive breakpoint. @returns The current layout. */
  function Probe(props: { host: HTMLElement; limit: number }) {
    return <output>{String(useQuireNarrowLayout(props.host, props.limit))}</output>;
  }
  const visible = document.createElement("section");
  Object.defineProperty(visible, "clientWidth", { value: 560 });
  await render(<Probe host={visible} limit={560} />);
  expect(container.textContent).toBe("true");
  await render(<Probe host={document.createElement("section")} limit={560} />);
  expect(container.textContent).toBe("true");
  await render(<Probe host={visible} limit={559} />);
  expect(container.textContent).toBe("false");
  await render(<Probe host={visible} limit={560} />);
  expect(container.textContent).toBe("true");
});

test("busy and disabled block native click activation while preserving the ref", async () => {
  const clicked = vi.fn();
  const ref = createRef<HTMLButtonElement>();
  for (const state of [{ busy: true }, { disabled: true }, {}]) {
    await render(<QuireButton {...state} ref={ref} onClick={clicked}>Save</QuireButton>);
    ref.current!.click();
  }
  expect(clicked).toHaveBeenCalledOnce();
  expect(ref.current!.disabled).toBe(false);
});

test("keeps one tab stop per instance as controls are removed or disabled", async () => {
  const change = vi.fn();
  /** @param disabled - Whether to skip the first command. @returns Two independent toolbars. */
  function scene(disabled: boolean) {
    return <>
      <QuireToolbar label="Text" overflow="visible">
        <QuireToolbarAction tooltip={false} label="Clear" disabled={disabled} />
        <QuireToolbarToggle tooltip={false} label="Bold" defaultPressed="mixed" onPressedChange={change} />
      </QuireToolbar>
      <QuireToolbar label="Other" overflow="visible">
        <QuireToolbarAction tooltip={false} label="Copy" />
      </QuireToolbar>
    </>;
  }
  await render(scene(false));
  const buttons = Array.from(container.querySelectorAll("button"));
  expect(buttons.map(button => button.tabIndex)).toEqual([0, -1, 0]);
  await render(scene(true));
  await vi.waitFor(() => expect(buttons.map(button => button.tabIndex)).toEqual([-1, 0, 0]));
  await act(() => buttons[1]!.click());
  expect(change).toHaveBeenCalledExactlyOnceWith(true);
  expect(buttons[1]!.getAttribute("aria-pressed")).toBe("true");
  await render(null);
  expect(container.childElementCount).toBe(0);
});

test("a closed toolbar select yields navigation keys to its siblings without changing its value", async () => {
  const change = vi.fn();
  await render(<QuireToolbar label="Text" overflow="visible">
    <QuireToolbarAction tooltip={false} label="Before" />
    <QuireSelect toolbarItem label="Style" items={[{ value: "h", label: "Heading" }]} onValueChange={change} />
    <QuireToolbarAction tooltip={false} label="After" />
  </QuireToolbar>);
  const buttons = Array.from(container.querySelectorAll("button"));
  expect(buttons.map(button => button.tabIndex)).toEqual([0, -1, -1]);
  await act(() => {
    buttons[1]!.focus();
    buttons[1]!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
  });
  expect(document.activeElement).toBe(buttons[2]);
  expect(change).not.toHaveBeenCalled();
});

test("configured toolbar reuses untouched entries while executing the latest callbacks", async () => {
  const item = { value: "custom", label: "Custom", kind: "custom" } as const;
  const draw = vi.fn(() => <button>Custom</button>);
  const first = vi.fn(), latest = vi.fn();
  /** @param execute - Current host command. @param label - Sibling label. @returns One unchanged custom control and a changing neighbor. */
  function scene(execute: () => void, label: string) {
    return <QuireToolbar label="Tools" items={[item, { label, value: "apply", tooltip: false }]} renderItem={draw} onExecute={execute} />;
  }
  await render(scene(first, "Apply"));
  const calls = draw.mock.calls.length;
  expect(calls).toBeGreaterThan(0);
  await render(scene(latest, "Replace"));
  expect(draw).toHaveBeenCalledTimes(calls);
  container.querySelector<HTMLButtonElement>('[aria-label="Replace"]')!.click();
  expect(first).not.toHaveBeenCalled();
  expect(latest).toHaveBeenCalledOnce();
});
