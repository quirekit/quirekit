import { describe, expect, it } from "vitest";
import type { QuirePageGeometry } from "../geometry/types";
import type { QuirePageFragment } from "../types";
import type { QuireBodyPlacementBox } from "./types";
import { resolveQuirePageVerticalShifts as resolve, shiftQuireTranslationForBlock } from "./vertical-alignment";

type QuireLayoutBox = QuireBodyPlacementBox & { readonly table?: unknown };
/** @param pages - Pages. @param boxes - Boxes. @param geometry - Geometry. @returns Shifts, treating table boxes as opaque. */
const resolveQuirePageVerticalShifts = (pages: readonly QuirePageFragment[], boxes: readonly QuireLayoutBox[], geometry: QuirePageGeometry) =>
  resolve(pages, boxes, geometry, box => box.table !== undefined);

/** @param index - Page index. @param height - Used body height. @param extra - Extra page fields. @returns Page with a 700px body. */
function page(index: number, height: number, extra: Partial<QuirePageFragment> = {}): QuirePageFragment {
  return {
    pageIndex: index, range: { from: 0, to: 10 }, pageRect: { x: 0, y: 0, width: 800, height: 1000 },
    bodyRect: { x: 100, y: 100, width: 600, height: 700 }, rect: { x: 100, y: 100, width: 600, height },
    sourceFlowY: index * 1000, sourceFlowHeight: height, endInfo: { kind: "content-exhausted" }, ...extra
  } as QuirePageFragment;
}

/** @param from - Start position. @param y - Source top. @param height - Height. @returns Top-level box. */
function box(from: number, y: number, height: number): QuireLayoutBox {
  return { id: `b${from}`, range: { from, to: from + 1 }, rect: { x: 0, y, width: 600, height } } as QuireLayoutBox;
}

const geometry = (alignment: QuirePageGeometry["verticalAlignment"], extra: Partial<QuirePageGeometry> = {}): QuirePageGeometry =>
  ({ pageRect: { x: 0, y: 0, width: 800, height: 1000 }, bodyRect: { x: 100, y: 100, width: 600, height: 700 }, verticalAlignment: alignment, ...extra });

describe("page vertical alignment", () => {
  it("counts the after spacing that pagination drops below the last block", () => {
    const pages = [page(0, 100)];
    // The last paragraph's line ends at 100; its box adds 24px of after spacing.
    const last = { ...box(5, 60, 64), textFragments: [{ rect: { x: 0, y: 60, width: 10, height: 40 } }] } as unknown as QuireLayoutBox;
    expect(resolveQuirePageVerticalShifts(pages, [box(1, 0, 60), last], geometry("bottom")).get(0)).toEqual({ dy: 576 });
  });

  it("looks through structural containers when spreading justified space", () => {
    const section = { ...box(0, 0, 90), range: { from: 0, to: 12 }, children: [box(1, 0, 30), box(5, 30, 30), box(9, 60, 30)] } as QuireLayoutBox;
    expect(resolveQuirePageVerticalShifts([page(0, 90)], [section], geometry("justify")).get(0)?.blocks?.map(shift => shift.from)).toEqual([5, 9]);
  });

  it("centers and bottom-aligns the free space of each page", () => {
    const pages = [page(0, 100), page(1, 700)];
    expect([...resolveQuirePageVerticalShifts(pages, [], geometry("center"))]).toEqual([[0, { dy: 300 }]]);
    expect([...resolveQuirePageVerticalShifts(pages, [], geometry("bottom"))]).toEqual([[0, { dy: 600 }]]);
  });

  it("keeps shared pages and pages with notes at the top", () => {
    const pages = [page(0, 100), page(1, 100), page(2, 100, { noteAreaHeight: 40 })];
    expect([...resolveQuirePageVerticalShifts(pages, [], geometry("center", { firstPageBodyTop: 300 }))]).toEqual([[1, { dy: 300 }]]);
    expect([...resolveQuirePageVerticalShifts(pages.slice(0, 2), [], geometry("center", { lastPageShared: true }))]).toEqual([[0, { dy: 300 }]]);
  });

  it("spreads justified free space between top-level blocks", () => {
    const pages = [page(0, 90)];
    const boxes = [box(1, 0, 30), box(5, 30, 30), box(9, 60, 30)];
    const shift = resolveQuirePageVerticalShifts(pages, boxes, geometry("justify")).get(0)!;
    expect(shift).toEqual({ dy: 0, blocks: [{ from: 5, dy: 305 }, { from: 9, dy: 610 }] });
    const projection = { dy: 10, blockShifts: shift.blocks };
    expect(shiftQuireTranslationForBlock(projection, 1).dy).toBe(10);
    expect(shiftQuireTranslationForBlock(projection, 7).dy).toBe(315);
    expect(shiftQuireTranslationForBlock(projection, 9).dy).toBe(620);
  });

  it("counts a paragraph only on the pages its lines start on", () => {
    const line = (y: number) => ({ rect: { x: 0, y, width: 10, height: 30 } });
    const breakParagraph = { ...box(9, 60, 40), textFragments: [line(60)] } as unknown as QuireLayoutBox;
    const pages = [page(0, 90), page(1, 90, { sourceFlowY: 100 })];
    const boxes = [box(1, 0, 30), box(5, 30, 30), breakParagraph, box(13, 100, 30), box(17, 130, 30), box(21, 160, 30)];
    const shifts = resolveQuirePageVerticalShifts(pages, boxes, geometry("justify"));
    expect(shifts.get(0)?.blocks?.map(shift => shift.from)).toEqual([5, 9]);
    expect(shifts.get(1)?.blocks?.map(shift => shift.from)).toEqual([17, 21]);
  });

  it("keeps a justified page at the top when it has one block or its last block continues", () => {
    expect(resolveQuirePageVerticalShifts([page(0, 30)], [box(1, 0, 30)], geometry("justify")).size).toBe(0);
    const continued = [page(0, 60), page(1, 50, { range: { from: 5, to: 10 } })];
    expect(resolveQuirePageVerticalShifts(continued, [box(1, 0, 30), box(5, 30, 80)], geometry("justify")).size).toBe(0);
  });
});
