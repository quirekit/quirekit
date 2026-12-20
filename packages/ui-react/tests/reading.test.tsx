// @vitest-environment happy-dom
import { act, createRef, StrictMode, type ReactNode } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { QuireSpace, QuireTypography } from "../src/layout";
import { QuireProseAbbr, QuireProseContainer, QuireProseFiles } from "../src/prose";
import { QuireLocaleProvider } from "../src/providers/context";

let host: HTMLDivElement;
let root: Root | undefined;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
});

afterEach(async () => {
  await act(() => root?.unmount());
  root = undefined;
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** @param tree - Reading components to mount. @returns Completion of rendering in strict mode. */
async function render(tree: ReactNode) {
  root ??= createRoot(host);
  await act(() => root!.render(<StrictMode><QuireLocaleProvider locale="en">{tree}</QuireLocaleProvider></StrictMode>));
}

test("local disclosure preserves native form state and accessible relationships", async () => {
  const changed = vi.fn();
  const ref = createRef<HTMLOListElement>();
  await render(<QuireSpace as="ol" ref={ref} start={2}>
    <li><QuireProseContainer title="Notes" tone="info" collapsible onOpenChange={changed}>
      <input defaultValue="Note" />
    </QuireProseContainer></li>
  </QuireSpace>);
  expect(ref.current?.start).toBe(2);
  const button = host.querySelector("button")!;
  const body = document.getElementById(button.getAttribute("aria-controls")!)!;
  const input = body.querySelector("input")!;
  input.value = "Edited";
  expect(button.getAttribute("aria-label")).toBe("Collapse Notes");
  await act(() => button.click());
  expect(changed).toHaveBeenCalledExactlyOnceWith(false);
  expect(body.hidden).toBe(true);
  expect(button.getAttribute("aria-expanded")).toBe("false");
  expect(button.getAttribute("aria-label")).toBe("Expand Notes");
  await act(() => button.click());
  expect(body.hidden).toBe(false);
  expect(body.querySelector("input")?.value).toBe("Edited");
});

test("controlled disclosure waits for host acceptance and cannot hide static content", async () => {
  const request = vi.fn();
  await render(<QuireProseContainer title="More" open={false} collapsible onOpenChange={request}>Text</QuireProseContainer>);
  const button = host.querySelector("button")!;
  const body = host.querySelector<HTMLElement>(".qk-prose-container__body")!;
  await act(() => button.click());
  expect(request).toHaveBeenCalledExactlyOnceWith(true);
  expect(body.hidden).toBe(true);
  await render(<QuireProseContainer title="More" open collapsible onOpenChange={request}>Text</QuireProseContainer>);
  expect(body.hidden).toBe(false);
  await render(<QuireProseContainer title="More" open={false}>Text</QuireProseContainer>);
  expect(host.querySelector("button")).toBeNull();
  expect(body.hidden).toBe(false);
});

test("only the active source mounts and removing the selection falls back without rewriting the model", async () => {
  const changed = vi.fn();
  /** @param files - Available source files. @returns A host-controlled file example. */
  function scene(files: string[]) {
    return <QuireProseFiles files={files} value="two" onValueChange={changed}>
      {name => <textarea defaultValue={name} />}
    </QuireProseFiles>;
  }
  await render(scene(["one", "two"]));
  const active = host.querySelector("textarea")!;
  expect(active.value).toBe("two");
  active.value = "changed";
  await render(scene(["one"]));
  expect(active.isConnected).toBe(false);
  expect(host.querySelector("textarea")?.value).toBe("one");
  expect(host.querySelector("[role=combobox]")).toBeNull();
  await render(scene([]));
  expect(host.querySelector("textarea")).toBeNull();
  expect(changed).not.toHaveBeenCalled();
});

test("inline abbreviation hydration preserves the host ID, custom tab stop and DOM shape", async () => {
  const tree = <p>
    <QuireProseAbbr id="api" title="Application Programming Interface">API</QuireProseAbbr>
    <QuireTypography as="abbr" id="html" title="Hypertext Markup Language" tabIndex={-1}>HTML</QuireTypography>
  </p>;
  const warnings = vi.spyOn(console, "error");
  const mismatch = vi.fn();
  host.innerHTML = renderToString(tree);
  const before = host.querySelector("#api");
  await act(() => { root = hydrateRoot(host, tree, { onRecoverableError: mismatch }); });
  expect(host.querySelector("#api")).toBe(before);
  expect(host.querySelector<HTMLElement>("#api")!.tabIndex).toBe(0);
  expect(host.querySelector<HTMLElement>("#html")!.tabIndex).toBe(-1);
  expect(host.querySelector("button, div, [title]")).toBeNull();
  expect(mismatch).not.toHaveBeenCalled();
  expect(warnings).not.toHaveBeenCalled();
});
