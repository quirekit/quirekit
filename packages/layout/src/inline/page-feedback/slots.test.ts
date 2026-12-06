import { expect, it } from "vitest";
import { intersectQuireTextLineSlotRows, mergeQuireTextLineSlotPasses } from "./slots";

it("keeps only space free in both row lists and the full width for missing rows", () => {
  expect(intersectQuireTextLineSlotRows([[{ x: 0, width: 50 }, { x: 80, width: 20 }]], [[{ x: 30, width: 70 }], [{ x: 10, width: 40 }]], Infinity))
    .toEqual([[{ x: 30, width: 20 }, { x: 80, width: 20 }], [{ x: 10, width: 40 }]]);
  expect(intersectQuireTextLineSlotRows([[{ x: 0, width: 10 }]], [[{ x: 20, width: 10 }]], 100)).toEqual([[]]);
});

it("merges passes into the slots free in every pass with their signature", () => {
  const merged = mergeQuireTextLineSlotPasses([new Map([[3, { rows: [[{ x: 0, width: 60 }]] }]]),
    new Map([[3, { rows: [[{ x: 20, width: 80 }]] }], [9, { rows: [[{ x: 5, width: 5 }]] }]])]);
  expect(merged.get(3)).toEqual({ rows: [[{ x: 20, width: 40 }]], signature: "20:40" });
  expect(merged.get(9)?.signature).toBe("5:5");
});
