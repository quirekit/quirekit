import { expect, it } from "vitest";
import { createItem, stroke } from "../../model/objects";
import { lassoHit } from "./lasso";

/** @param x - Horizontal center. @param y - Vertical center. @returns A small diamond at a visible scene point. */
function diamond(x: number, y: number) {
  return [{ x: x - 3, y }, { x, y: y - 3 }, { x: x + 3, y }, { x, y: y + 3 }];
}

const start = { x: 0, y: 0 };
const end = { x: 100, y: 0 };

it("selects a sparse line by the visible segment, including after rotation", () => {
  const line = stroke(createItem("line", start), [start, end]);
  expect(lassoHit(line, diamond(21, 0))).toBe(true);
  expect(lassoHit({ ...line, locked: true }, diamond(21, 0))).toBe(false);
  const vertical = { ...line, angle: Math.PI / 2 };
  expect(lassoHit(vertical, diamond(21, 0))).toBe(false);
  expect(lassoHit(vertical, diamond(50, 32))).toBe(true);
});

it("selects the quadratic body without treating the invisible control as ink", () => {
  const line = stroke(createItem("arrow", start), [start, { x: 50, y: 100 }, end]);
  const arrow = { ...line, roundness: { type: 2 }, customData: { quirekitCurve: "quadratic" } };
  expect(lassoHit(arrow, diamond(50, 50))).toBe(true);
  expect(lassoHit(arrow, diamond(50, 100))).toBe(false);
  expect(lassoHit(arrow, diamond(40, 1))).toBe(false);
});

it("does not expand a frame when the loop crosses only two opposite corners", () => {
  const frame = { ...createItem("frame", start), width: 100, height: 100 };
  const diagonal = [{ x: -5, y: 0 }, { x: 0, y: -5 }, { x: 105, y: 100 }, { x: 100, y: 105 }];
  expect(lassoHit(frame, diagonal)).toBe(false);
});
