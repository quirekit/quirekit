import { describe, expect, it } from "vitest";
import { resolveDrawingLineEnd } from "./resolve";
import type { DrawingShapeSegment } from "../model/types";

/** @param segments - Marker outline. @returns Points of every non-close segment. */
const points = (segments: readonly DrawingShapeSegment[]) => segments.flatMap(segment => segment.kind === "close-path" ? [] : [segment.point]);
const right = { tip: { x: 100, y: 50 }, direction: { x: 1, y: 0 }, minimumLineWidth: 2 };

describe("line-end markers", () => {
  it("sizes a medium triangle from the two-point minimum and puts its tip on the endpoint", () => {
    const end = resolveDrawingLineEnd({ type: "triangle", width: "med", length: "med" }, { ...right, lineWidth: 0.75 });
    expect(points(end.segments)).toEqual([{ x: 100, y: 50 }, { x: 94, y: 53 }, { x: 94, y: 47 }]);
    expect(end.paint).toBe("fill"); expect(end.inset).toBeCloseTo(3.6, 9);
  });

  it("scales with a line wider than the minimum and follows the line direction", () => {
    const end = resolveDrawingLineEnd({ type: "triangle", width: "lg", length: "sm" }, { tip: { x: 0, y: 0 }, direction: { x: 0, y: -1 }, minimumLineWidth: 2, lineWidth: 4 });
    expect(points(end.segments).map(point => ({ x: Math.round(point.x), y: Math.round(point.y) }))).toEqual([{ x: 0, y: 0 }, { x: 10, y: 8 }, { x: -10, y: 8 }]);
  });

  it("centers a diamond on the endpoint and strokes an open arrow", () => {
    const diamond = resolveDrawingLineEnd({ type: "diamond", width: "sm", length: "sm" }, { ...right, lineWidth: 1 });
    expect(points(diamond.segments)).toEqual([{ x: 102, y: 50 }, { x: 100, y: 52 }, { x: 98, y: 50 }, { x: 100, y: 48 }]);
    const arrow = resolveDrawingLineEnd({ type: "arrow", width: "med", length: "med" }, { ...right, lineWidth: 1 });
    expect(arrow).toMatchObject({ paint: "stroke", inset: 0.5 });
    expect(points(arrow.segments)).toEqual([{ x: 93.5, y: 53 }, { x: 99.5, y: 50 }, { x: 93.5, y: 47 }]);
  });
});
