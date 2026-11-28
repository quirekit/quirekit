import { describe, expect, it } from "vitest";
import { extendInlineRunMetricsForLineExtentShift } from "./line-extent-shift";
import { resolveQuireTextMetricStyle } from "../text/style/metrics";
import type { QuireInlineTextRun } from "./types";

const run = (lineExtentShift?: number): QuireInlineTextRun => ({
  text: "x", font: "20px Fixture", range: { from: 0, to: 1 }, marks: [], ...(lineExtentShift === undefined ? {} : { lineExtentShift })
});

describe("absolute baseline offset", () => {
  it("resolves pt and px offsets, the last valid one winning", () => {
    expect(resolveQuireTextMetricStyle([{ baselineOffset: "3pt" }, { baselineOffset: "bad" }])).toEqual({ baselineOffset: 4 });
    expect(resolveQuireTextMetricStyle([{ baselineOffset: "3pt" }, { baselineOffset: "-2px" }])).toEqual({ baselineOffset: -2 });
    expect(resolveQuireTextMetricStyle([{ baselineOffset: "0pt" }])).toEqual({ baselineOffset: 0 });
  });

  it("grows the line above a raised run and below a lowered one", () => {
    const metrics = { width: 0, ascent: 16, descent: 4, lineHeight: 24 };
    expect(extendInlineRunMetricsForLineExtentShift(run(5), metrics)).toEqual({ width: 0, ascent: 21, descent: 4, lineHeight: 29 });
    expect(extendInlineRunMetricsForLineExtentShift(run(-5), metrics)).toEqual({ width: 0, ascent: 16, descent: 9, lineHeight: 29 });
    expect(extendInlineRunMetricsForLineExtentShift(run(), metrics)).toBe(metrics);
  });
});
