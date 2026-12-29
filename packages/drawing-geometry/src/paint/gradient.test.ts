import { describe, expect, it } from "vitest";
import type { DrawingGradient } from "../model/types";
import { resolveDrawingDash } from "./dash";
import { resolveOutlineGradientFacets, resolveRectGradientFacets } from "./facets";
import { readDrawingOutline } from "./outline";
import { resolveDrawingGradient } from "./resolve";
import type { DrawingGradientFacet, DrawingPaintPoint } from "./types";

const center = { left: 0.5, top: 0.5, right: 0.5, bottom: 0.5 };
const rect = { x: 10, y: 20, width: 100, height: 50 };
const stops = [{ position: 0, color: "#ffffff", opacity: 1 }, { position: 1, color: "#1f4e79", opacity: 0.5 }];

/** @param points - Corners. @returns Twice the enclosed area, without its sign. */
function area(points: readonly DrawingPaintPoint[]): number {
  return Math.abs(points.reduce((sum, point, index) => {
    const next = points[(index + 1) % points.length]!;
    return sum + point.x * next.y - next.x * point.y;
  }, 0)) / 2;
}

/** @param facets - Pieces. @returns Area of all of them. */
function total(facets: readonly DrawingGradientFacet[]): number {
  return facets.reduce((sum, facet) => sum + area(facet.points), 0);
}

describe("rectangular gradient", () => {
  it.each([["center", center], ["corner", { left: 0, top: 0, right: 1, bottom: 1 }], ["area", { left: 0.2, top: 0.3, right: 0.4, bottom: 0.1 }]])(
    "covers the box once from a focus at its %s", (_name, focus) => {
      expect(total(resolveRectGradientFacets(rect, focus))).toBeCloseTo(5000);
    });

  it("ends every piece on the side it faces", () => {
    const [top, right] = resolveRectGradientFacets(rect, center);
    expect([top!.from, top!.to]).toEqual([{ x: 60, y: 45 }, { x: 60, y: 20 }]);
    expect([right!.from, right!.to]).toEqual([{ x: 60, y: 45 }, { x: 110, y: 45 }]);
  });

  it("goes on past the box in the last color", () => {
    const [top] = resolveRectGradientFacets(rect, center, 0.1);
    expect(top!.points).toContainEqual({ x: 0, y: 15 });
    expect(top!.to).toEqual({ x: 60, y: 20 });
  });
});

describe("gradient that follows an outline", () => {
  const triangle = [{ x: 50, y: 0 }, { x: 100, y: 50 }, { x: 0, y: 50 }];

  it("ends every piece square to its side", () => {
    const facets = resolveOutlineGradientFacets(triangle, { x: 50, y: 30 })!;
    expect(total(facets)).toBeCloseTo(2500);
    expect(facets[1]!.to).toEqual({ x: 50, y: 50 });
  });

  it("is given up when a side hides another from the focus", () => {
    expect(resolveOutlineGradientFacets([{ x: 0, y: 0 }, { x: 50, y: 40 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 0, y: 50 }], { x: 5, y: 40 })).toBeUndefined();
  });

  it("turns with the shape and is round without an outline", () => {
    const gradient: DrawingGradient = { type: "shape", angle: 0, scaled: false, rotateWithShape: false, focus: center, stops };
    const placement = { rect, transform: { rotation: 90, flipHorizontal: false, flipVertical: false } };
    const placed = resolveDrawingGradient(gradient, 1, { ...placement, outline: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 0, y: 50 }], reach: 0 });
    const top = placed.kind === "faceted" ? placed.facets[0]! : undefined;
    expect([top!.to.x, top!.to.y].map(value => Math.round(value))).toEqual([85, 45]);
    expect(placed.stops[1]).toEqual({ offset: 1, color: "rgba(31, 78, 121, 0.5)" });
    expect(resolveDrawingGradient(gradient, 1, placement).kind).toBe("radial");
  });
});

it("reads curves as short straight pieces and refuses several outlines", () => {
  const move = { kind: "move-to", point: { x: 0, y: 0 } } as const, close = { kind: "close-path" } as const;
  const curve = { kind: "quadratic-curve-to", control: { x: 10, y: 0 }, point: { x: 10, y: 10 } } as const;
  const outline = readDrawingOutline([move, curve, close])!;
  expect(outline).toHaveLength(13);
  expect([outline[6]!.x, outline[6]!.y].map(value => Math.round(value * 100) / 100)).toEqual([7.5, 2.5]);
  expect(readDrawingOutline([move, curve, close, move, curve, close])).toBeUndefined();
  expect(readDrawingOutline([move, curve])).toBeUndefined();
});

it("measures preset dashes in line widths", () => {
  expect(resolveDrawingDash("lgDashDot", 2)).toEqual([16, 6, 2, 6]);
  expect(resolveDrawingDash("solid", 2)).toBeUndefined();
});
