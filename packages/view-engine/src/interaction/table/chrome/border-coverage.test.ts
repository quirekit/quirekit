import { describe, expect, it } from "vitest";
import type { QuireTableBorderPaint, QuireTableLineSegment } from "@quirekit/layout/table";
import { createQuireTableBorderPaintCoverage } from "./border-coverage";

const epsilon = 0.01;

/**
 * Reference coverage: scans every paint on the candidate's orientation.
 *
 * @param candidate - Candidate edge.
 * @param paints - Resolved border paints.
 * @returns Whether one paint covers the candidate.
 */
function referenceCovered(candidate: QuireTableLineSegment, paints: readonly QuireTableBorderPaint[]): boolean {
  const horizontal = (line: QuireTableLineSegment) => Math.abs(line.from.y - line.to.y) <= epsilon;
  const span = (line: QuireTableLineSegment, h: boolean) => h
    ? [line.from.y, Math.min(line.from.x, line.to.x), Math.max(line.from.x, line.to.x)]
    : [line.from.x, Math.min(line.from.y, line.to.y), Math.max(line.from.y, line.to.y)];
  const h = horizontal(candidate);
  const [fixed, start, end] = span(candidate, h);
  return paints.some((paint) => {
    if (horizontal(paint) !== h) return false;
    const [pf, ps, pe] = span(paint, h);
    if (Math.abs(pf! - fixed!) > epsilon) return false;
    return ps! <= start! + epsilon && pe! >= end! - epsilon;
  });
}

/**
 * Creates a paint between two points.
 *
 * @param id - Paint id.
 * @param from - Start point.
 * @param to - End point.
 * @returns Border paint.
 */
function paint(id: number, from: { x: number; y: number }, to: { x: number; y: number }): QuireTableBorderPaint {
  return { id: `p${id}`, from, to, strokeStyle: "#000", lineWidth: 1 };
}

describe("table border paint coverage", () => {
  it("answers like a scan of every paint, including near bucket boundaries", () => {
    const paints: QuireTableBorderPaint[] = [];
    const candidates: QuireTableLineSegment[] = [];
    let id = 0;
    for (const base of [0, 0.5, 0.495, 0.505, 1.4999, 1.5001, 2.009, 2.991, 37.25]) {
      for (const offset of [-0.011, -0.01, -0.004, 0, 0.004, 0.01, 0.011]) {
        const y = base + offset;
        paints.push(paint(id++, { x: 0, y }, { x: 50, y }), paint(id++, { x: y, y: 10 }, { x: y, y: 30 }));
      }
      candidates.push(
        { from: { x: 10, y: base }, to: { x: 40, y: base } },
        { from: { x: 40, y: base }, to: { x: 60, y: base } },
        { from: { x: base, y: 12 }, to: { x: base, y: 28 } },
        { from: { x: base, y: 5 }, to: { x: base, y: 28 } }
      );
    }
    paints.push(paint(id++, { x: Number.NaN, y: 3 }, { x: Number.NaN, y: 9 }));
    candidates.push({ from: { x: Number.NaN, y: 4 }, to: { x: Number.NaN, y: 8 } });

    const covered = createQuireTableBorderPaintCoverage(paints);
    for (const candidate of candidates) {
      expect(covered(candidate)).toBe(referenceCovered(candidate, paints));
    }
  });
});
