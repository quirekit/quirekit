// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { createDataView } from "@quirekit/data-view";
import { expect, it, vi } from "vitest";
import { DataViewWorkspace } from "./workspace";

it("shows the empty table and stages a new record without changing its source", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  const host = document.createElement("div"), root = createRoot(host);
  document.body.appendChild(host);
  const value = createDataView("table"), onApply = vi.fn();
  if (value.source.kind !== "inline") throw new Error("Expected inline data");
  try {
    await act(() => root.render(createElement(DataViewWorkspace,{value,onApply})));
    const add = host.querySelector<HTMLButtonElement>("[data-dv-add-record]");
    expect(add).toBeTruthy();
    await act(async () => { add!.click(); });
    expect(host.querySelector(".dv-cell-action")).toBeTruthy();
    expect(value.source.dataset.records).toHaveLength(0);
    expect(onApply).not.toHaveBeenCalled();
    await act(async () => { host.querySelector<HTMLButtonElement>(".dv-footer button:last-child")!.click(); });
    expect(onApply.mock.calls[0]?.[0].value.source.dataset.records).toHaveLength(1);
  } finally {
    await act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
