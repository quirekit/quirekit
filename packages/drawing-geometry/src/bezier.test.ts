import { expect, it } from "vitest";
import { bisectQuadratic, cubicPoint, quadraticPoint } from "./bezier";

it("keeps both halves and the elevated cubic on the same quadratic in either direction", () => {
  const from = { x: -82, y: 106 },
    to = { x: 42, y: -25 },
    control = { x: -115, y: 180 };
  for (const [a, b, c] of [
    [from, control, to],
    [to, control, from],
    [from, control, from],
    [to, to, to]
  ] as const) {
    const [left, middle, right] = bisectQuadratic(a, b, c);
    // The two endpoint-relative handles used by relationship lines represent the same arc.
    const first = { x: a.x + ((b.x - a.x) * 2) / 3, y: a.y + ((b.y - a.y) * 2) / 3 };
    const last = { x: c.x + ((b.x - c.x) * 2) / 3, y: c.y + ((b.y - c.y) * 2) / 3 };
    for (const t of [0, 0.125, 0.4, 0.5, 0.65, 0.75, 1]) {
      const expected = quadraticPoint(a, b, c, t);
      const split = t < 0.5 ? quadraticPoint(a, left, middle, t * 2) : quadraticPoint(middle, right, c, t * 2 - 1);
      const elevated = cubicPoint(a, first, last, c, t);
      for (const axis of ["x", "y"] as const) {
        expect(split[axis]).toBeCloseTo(expected[axis], 10);
        expect(elevated[axis]).toBeCloseTo(expected[axis], 10);
      }
    }
  }
});
