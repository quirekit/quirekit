// @vitest-environment happy-dom
import { StrictMode, act, useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, onTestFinished, test, vi } from "vitest";
import { QuireChoicePicker } from "../src/tasks";

const items = ["English", "Chinese", "French"].map(value => ({ label: value, value }));

/** @param delay - Optional service completion. @returns The controlled host and its commit events. */
async function setup(delay?: Promise<void>) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const commit = vi.fn(), visibility = vi.fn();
  const submit = vi.fn();
  /** @returns A host writing its selection synchronously or replacing it during a pending service. */
  function Host() {
    const [value, setValue] = useState<readonly string[]>(["English"]);
    return <>
      <button onClick={() => setValue(["French"])}>Replace</button>
      <QuireChoicePicker defaultOpen presentation="bottom" title="Language" value={value} items={items}
        onOpenChange={visibility} onCommit={commit} submit={request => {
          submit(request);
          if (delay) return delay;
          setValue(request.value);
        }} />
    </>;
  }
  onTestFinished(async () => {
    await act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  });
  await act(async () => root.render(<StrictMode><Host /></StrictMode>));
  await act(async () => document.querySelectorAll<HTMLElement>('[role="option"]')[1]!.click());
  expect(submit).toHaveBeenCalledTimes(1);
  return { commit, visibility, host, request: submit.mock.calls[0]![0] };
}

test("a synchronous controlled selection commits and closes exactly once", async () => {
  const { commit, visibility, request } = await setup();
  expect(request.value).toEqual(["Chinese"]);
  expect(commit.mock.calls).toEqual([[request]]);
  expect(visibility.mock.calls).toEqual([[false]]);
});

test("a host replacement cancels pending work without committing or closing", async () => {
  let finish!: () => void;
  const { commit, visibility, host, request } = await setup(new Promise<void>(resolve => { finish = resolve; }));
  await act(async () => host.querySelector("button")!.click());
  expect(request.signal.aborted).toBe(true);
  await act(() => finish());
  expect(commit).not.toHaveBeenCalled();
  expect(visibility).not.toHaveBeenCalled();
});
