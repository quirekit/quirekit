import { parseWorkbookRange } from "@quirekit/workbook";
import { expect, it, vi } from "vitest";
import { createWorkbookSocketPresence } from "./presence";

it("keeps only the latest position through backpressure and drops work from an old socket", () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  try {
    const send = vi.fn(() => false);
    const presence = createWorkbookSocketPresence(send);
    const focus = { range: parseWorkbookRange("orders", "A1"), revision: 8 };
    const final = { ...focus, range: parseWorkbookRange("orders", "A1:D3") };
    presence.select(focus);
    presence.select(final);
    expect(send.mock.calls).toEqual([[focus]]);
    vi.advanceTimersByTime(124);
    expect(send).toHaveBeenCalledOnce();
    send.mockReturnValue(true);
    vi.advanceTimersByTime(1);
    expect(send.mock.calls).toEqual([[focus], [final]]);
    presence.select(null);
    presence.reset();
    vi.advanceTimersByTime(125);
    expect(send).toHaveBeenCalledTimes(2);
  } finally { vi.useRealTimers(); }
});
