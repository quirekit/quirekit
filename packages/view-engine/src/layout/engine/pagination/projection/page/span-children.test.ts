import { describe, expect, it } from "vitest";
import { shiftQuireStableLeafBox } from "../../../../cache/block/layout-shift";
import { createQuireChildSpanList, type QuireChildSpan, type QuireChildSpanWork } from "@quirekit/layout/block-flow";
import type { QuireLayoutBox } from "../../../types";
import type { QuirePageBodyProjection } from "../types";
import { filterQuireContainerChildrenForProjections } from "./ownership";
import { filterQuireSpannedContainerChildren } from "./span-children";

describe("spanned container children for projections", () => {
  it("keeps exactly the children a plain child array would keep, for every window", () => {
    const boxes = createBoxes();
    const moved = boxes.map((box, index) => index < 80 ? box : shiftQuireStableLeafBox(box, 5) ?? box);
    for (let page = 0; page < 30; page += 1) {
      for (const pages of [1, 2]) {
        // Page ranges are slightly out of step with the flow bands, as they are
        // when a paragraph straddles a page boundary.
        const projections = Array.from({ length: pages }, (_, offset) => createProjection(page + offset, (page + offset) * 173, 173,
          { from: (page + offset) * 61 + 3, to: (page + offset + 1) * 61 + 9 }));
        const { list, work } = createList([span(boxes, 0, 80, 0), span(boxes, 80, 120, 5)]);
        const expected = filterQuireContainerChildrenForProjections(moved, projections);
        expect(describe_(filterQuireSpannedContainerChildren(list, projections)), `page ${page}, ${pages} pages`).toEqual(describe_(expected));
        expect(work.arrays).toBe(0);
        // Only children near the window and the two with independent products are placed.
        expect(work.placed).toBeLessThanOrEqual(expected.length + 6);
      }
    }
  });

  it("finds the children of a window among boxes that moved in the flow", () => {
    const boxes = createBoxes();
    // Children 60.. sit 300 pixels lower than their origin boxes.
    const lowered = boxes.map((box, index) => index < 60 ? box : shiftQuireStableLeafBox(box, 0, 300) ?? box);
    for (let page = 0; page < 32; page += 1) {
      const projections = [createProjection(page, page * 173, 173, { from: page * 61 + 3, to: (page + 1) * 61 + 9 })];
      const work = { placed: 0, arrays: 0 };
      const list = createQuireChildSpanList([span(boxes, 0, 60, 0), { ...span(boxes, 60, 140, 0), flowDelta: 300 }], {
        shift: (box, delta, flow) => shiftQuireStableLeafBox(box, delta, flow) ?? box, placements: new WeakMap(), work
      });
      const expected = filterQuireContainerChildrenForProjections(lowered, projections);
      expect(describe_(filterQuireSpannedContainerChildren(list, projections)), `page ${page}`).toEqual(describe_(expected));
      expect(work.arrays).toBe(0);
    }
  });

  it("offers every child when a projection carries no measured flow band", () => {
    const boxes = createBoxes();
    const { list, work } = createList([span(boxes, 0, 200, 0)]);
    const projection = createProjection(0, undefined, undefined, { from: 0, to: 50 });
    expect(filterQuireSpannedContainerChildren(list, [projection])).toHaveLength(200);
    expect(work.arrays).toBe(1);
  });
});

/**
 * @returns Two hundred stacked leaf boxes of ten positions each; two carry products that leave their box.
 */
function createBoxes(): QuireLayoutBox[] {
  let y = 0;
  return Array.from({ length: 200 }, (_, index): QuireLayoutBox => {
    const height = index % 9 === 0 ? 0 : 18 + (index % 5) * 4;
    const box: QuireLayoutBox = {
      id: `box-${index}`,
      range: { from: index * 10, to: index * 10 + 10 },
      rect: { x: 0, y, width: 100, height },
      ...(index === 150 ? { paintBounds: { x: 0, y: y - 400, width: 100, height: 900 } } : {})
    };
    y += height + 2;
    return box;
  });
}

/**
 * @param spans - Child runs in source order.
 * @returns Span list placing boxes with the real stable-leaf shift, and its counters.
 */
function createList(spans: readonly QuireChildSpan<QuireLayoutBox>[]): {
  readonly list: ReturnType<typeof createQuireChildSpanList<QuireLayoutBox>>;
  readonly work: QuireChildSpanWork;
} {
  const work = { placed: 0, arrays: 0 };
  return {
    list: createQuireChildSpanList(spans, {
      shift: (box, delta) => shiftQuireStableLeafBox(box, delta) ?? box, placements: new WeakMap(), work
    }),
    work
  };
}

/**
 * @param source - Origin boxes.
 * @param sourceStart - First origin index.
 * @param count - Number of children.
 * @param positionDelta - Position delta of the run.
 * @returns Stable run over the origin boxes.
 */
function span(source: readonly QuireLayoutBox[], sourceStart: number, count: number, positionDelta: number): QuireChildSpan<QuireLayoutBox> {
  return { source, sourceStart, count, positionDelta, flowDelta: 0, indexDelta: 0, stable: true };
}

/**
 * @param boxes - Kept children.
 * @returns Their identity and geometry in order.
 */
function describe_(boxes: readonly QuireLayoutBox[]): unknown {
  return boxes.map(box => [box.id, box.range, box.rect]);
}

/**
 * @param pageIndex - Zero-based page index.
 * @param sourceFlowY - Measured flow top of the page, or undefined for an unmeasured page.
 * @param sourceFlowHeight - Measured flow height of the page.
 * @param range - Document range covered by the page.
 * @returns Page-body projection.
 */
function createProjection(
  pageIndex: number, sourceFlowY: number | undefined, sourceFlowHeight: number | undefined, range: { readonly from: number; readonly to: number }
): QuirePageBodyProjection {
  const rect = { x: 40, y: pageIndex * 200, width: 500, height: 173 };
  return {
    page: { pageIndex, range, pageRect: rect, bodyRect: rect, rect, sourceFlowY, sourceFlowHeight, endInfo: { openMarks: [], openNodes: [] } },
    dx: 40,
    dy: pageIndex * 200 - (sourceFlowY ?? 0)
  };
}
