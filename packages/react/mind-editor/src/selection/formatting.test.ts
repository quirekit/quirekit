// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { useMindFormatting } from "./formatting";
import type { MindControls } from "../types";

/** @param scope - Selection lifecycle under test. @returns The last readable topic style. */
function Preview(scope: MindControls) {
  return createElement("output", null, useMindFormatting(scope).fontSize);
}

it("keeps the last selection while composing or replacing the map, then reads the settled topics once", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  const root = createRoot(host);
  const getFormatting = vi.fn(() => ({ fontSize: 14 }));
  const engine = { getFormatting }, report = vi.fn();
  /** @param selectionVersion - Change counter on the editor.
   * @param composing - IME ownership. @param busy - Document replacement. */
  async function render(selectionVersion: number, composing = false, busy = false) {
    const state = { selectionVersion, composing, busy };
    const scope = { engine, report, state, revision: 1 } as unknown as MindControls;
    await act(async () => root.render(createElement(Preview, scope)));
  }
  try {
    await render(1);
    expect(host.textContent).toBe("14");
    getFormatting.mockReturnValue({ fontSize: 24 });
    await render(2, true);
    await render(3, false, true);
    expect(host.textContent).toBe("14");
    expect(getFormatting).toHaveBeenCalledTimes(1);
    await render(3);
    await render(3);
    expect(host.textContent).toBe("24");
    expect(getFormatting).toHaveBeenCalledTimes(2);
    const problem = new Error("Selection expired");
    getFormatting.mockImplementationOnce(() => { throw problem; });
    await render(4);
    expect(report).toHaveBeenCalledWith(problem);
    expect(host.textContent).toBe("24");
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
