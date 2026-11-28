import { describe, expect, it } from "vitest";
import { resolveQuirePageGeometryForIndex, translateQuirePageGeometry } from "./geometry";

describe("page geometry", () => {
  it("keeps mirrored paper margins distinct from header-constrained body rectangles", () => {
    const pageRect = { x: 10, y: 20, width: 300, height: 400 };
    const bodyRect = { x: 34, y: 60, width: 250, height: 320 };
    const even = { ...bodyRect, x: 40 };
    const template = { pageRect, bodyRect, pageGap: 18, marginRectVariants: { even },
      bodyRectVariants: { first: { ...bodyRect, y: 80 }, even: { ...even, y: 82 } } };
    expect(resolveQuirePageGeometryForIndex(template, 0)).toMatchObject({ marginRect: bodyRect, bodyRect: { y: 80 } });
    expect(resolveQuirePageGeometryForIndex(template, 1)).toMatchObject({ marginRect: { ...even, y: 478 }, bodyRect: { x: 40, y: 500 } });
    const placed = translateQuirePageGeometry(template, 10, 50);
    expect(resolveQuirePageGeometryForIndex(placed, 1)).toMatchObject({
      marginRect: { x: 50, y: 528 }, bodyRect: { x: 50, y: 550 }
    });
  });

  it("separates resolved page rectangles by the configured page gap", () => {
    expect(resolveQuirePageGeometryForIndex({
      pageRect: { x: 10, y: 20, width: 300, height: 400 },
      bodyRect: { x: 30, y: 60, width: 260, height: 320 },
      pageGap: 32
    }, 2)).toEqual({
      pageRect: { x: 10, y: 884, width: 300, height: 400 },
      bodyRect: { x: 30, y: 924, width: 260, height: 320 }
    });
  });

  it("selects first, even, and odd body rectangles before page translation", () => {
    const pageGeometry = {
      pageRect: { x: 10, y: 20, width: 300, height: 400 },
      bodyRect: { x: 30, y: 60, width: 260, height: 320 },
      pageGap: 20,
      bodyRectVariants: {
        first: { x: 30, y: 90, width: 260, height: 290 },
        even: { x: 30, y: 70, width: 260, height: 300 },
        odd: { x: 30, y: 80, width: 260, height: 295 }
      }
    };

    expect(resolveQuirePageGeometryForIndex(pageGeometry, 0).bodyRect).toEqual({
      x: 30,
      y: 90,
      width: 260,
      height: 290
    });
    expect(resolveQuirePageGeometryForIndex(pageGeometry, 1).bodyRect).toEqual({
      x: 30,
      y: 490,
      width: 260,
      height: 300
    });
    expect(resolveQuirePageGeometryForIndex(pageGeometry, 2).bodyRect).toEqual({
      x: 30,
      y: 920,
      width: 260,
      height: 295
    });
  });
});
