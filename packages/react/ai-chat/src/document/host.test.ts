// @vitest-environment happy-dom
import { act, createElement, Fragment } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { createAiDocumentProvider } from "./host";

vi.mock("../settings/dialog", () => ({
  ModelSettings: ({ locale, plugins }: { locale: string; plugins: readonly unknown[] }) =>
    createElement("span", null, locale + " (" + plugins.length + ")")
}));

it("uses one settings view for multiple editors, releases it on unmount and respects the host's provider list", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers({toFake:["requestAnimationFrame","cancelAnimationFrame"]});
  const { host, Settings } = createAiDocumentProvider({ ownerDocument: document, storage: localStorage, providers: [] });
  const node = document.createElement("div");
  const root = createRoot(node);
  try {
    await act(() => root.render(createElement(Fragment, null, createElement(Settings, { key: "first", locale: "en" }), createElement(Settings, { key: "second", locale: "zh-CN" }))));
    await act(() => host.configure?.());
    expect(node.textContent).toBe("");
    await act(() => { vi.runAllTimers(); });
    expect(node.textContent).toBe("en (0)");
    await act(() => root.render(createElement(Fragment, null, createElement(Settings, { key: "second", locale: "zh-CN" }))));
    await act(() => host.configure?.());
    await act(() => { vi.runAllTimers(); });
    expect(node.textContent).toBe("zh-CN (0)");
    await act(() => host.destroy());
    expect(node.textContent).toBe("");
  } finally {
    await act(() => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
