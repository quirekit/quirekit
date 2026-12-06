import { describe, expect, it } from "vitest";
import { resolveQuirePageBorders } from "./borders";
import type { QuirePageBorders } from "./types";

const page = { x: 0, y: 0, width: 600, height: 800 };
const margins = { x: 72, y: 72, width: 456, height: 656 };
const edge = (lineWidth: number, space: number, style = "single") => ({ style, lineWidth, space });
const box = (borders: Partial<QuirePageBorders>): QuirePageBorders =>
  ({ offsetFrom: "page", zOrder: "front", display: "allPages", ...borders });

describe("page borders (ISO/IEC 29500-1 §17.6.10)", () => {
  it("measures from the sheet edge to the border's outer edge", () => {
    const strokes = resolveQuirePageBorders(box({ top: edge(2, 24), left: edge(2, 24) }), page, margins, 0)!.strokes;
    const top = strokes.find(stroke => stroke.side === "top")!, left = strokes.find(stroke => stroke.side === "left")!;
    expect(top.from).toEqual({ x: 24, y: 25 });
    expect(top.to).toEqual({ x: 600, y: 25 });
    expect(left.from).toEqual({ x: 25, y: 24 });
    expect(left.to).toEqual({ x: 25, y: 800 });
  });

  it("measures from the page margins to the border's inner edge", () => {
    const strokes = resolveQuirePageBorders(box({ offsetFrom: "text", left: edge(1, 4), bottom: edge(1, 4) }), page, margins, 0)!.strokes;
    expect(strokes.find(stroke => stroke.side === "left")!.from).toEqual({ x: 67.5, y: 72 });
    expect(strokes.find(stroke => stroke.side === "bottom")!.from).toEqual({ x: 67, y: 732.5 });
  });

  it("shows the borders on the section's first page only, or on every page but the first", () => {
    const first = box({ display: "firstPage", top: edge(1, 10) }), rest = box({ display: "notFirstPage", top: edge(1, 10) });
    expect(resolveQuirePageBorders(first, page, margins, 0)).toBeDefined();
    expect(resolveQuirePageBorders(first, page, margins, 1)).toBeUndefined();
    expect(resolveQuirePageBorders(rest, page, margins, 0)).toBeUndefined();
    expect(resolveQuirePageBorders(rest, page, margins, 2)?.zOrder).toBe("front");
  });

  it("paints a double border as two lines of its width with an equal gap, and dashes dashed borders", () => {
    const strokes = resolveQuirePageBorders(box({ top: edge(3, 0, "double"), right: edge(2, 0, "dashed") }), page, margins, 0)!.strokes;
    expect(strokes.filter(stroke => stroke.side === "top").map(stroke => [stroke.ring, stroke.from.y, stroke.lineWidth]))
      .toEqual([[0, 7.5, 3], [1, 1.5, 3]]);
    expect(strokes.find(stroke => stroke.side === "right")!.lineDash).toEqual([8, 4]);
  });
});
