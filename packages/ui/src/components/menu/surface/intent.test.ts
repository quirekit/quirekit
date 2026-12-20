import { describe, expect, it } from "vitest";
import { headsIntoSubmenu } from "./intent";

describe("submenu pointer direction", () => {
  const panel = { top: 40, bottom: 320, left: 200, right: 400 };
  it("allows diagonal travel toward the near edge on either side", () => {
    expect(headsIntoSubmenu({ x: 100, y: 90 }, { x: 140, y: 160 }, panel)).toBe(true);
    expect(headsIntoSubmenu({ x: 500, y: 260 }, { x: 455, y: 180 }, panel)).toBe(true);
  });
  it("rejects vertical changes, turnarounds and travel outside a clipped edge", () => {
    const start = { x: 100, y: 90 };
    for (const point of [{ x: 100, y: 110 }, { x: 99, y: 100 }, { x: 115, y: 130 }, { x: 140, y: 65 }]) {
      expect(headsIntoSubmenu(start, point, panel)).toBe(false);
    }
    expect(headsIntoSubmenu({ x: 500, y: 260 }, { x: 504, y: 260 }, panel)).toBe(false);
  });
});
