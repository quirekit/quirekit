import { expect, it } from "vitest";
import { drawingWarpPaintGroups } from "./compound";

it("keeps overlaps across spaces but never crosses paint boundaries", () => {
  const items = ["a", "a ", "a", "b", "a", "c", "c"];
  const groups = drawingWarpPaintGroups(items, (a, b) => a.trim() === b.trim(),
    item => item === "a " ? undefined : { x: 0, y: 0, width: 1, height: 1 });
  expect(groups).toEqual([["a", "a ", "a"], ["b"], ["a"], ["c", "c"]]);
});

it("leaves touching bounds separate unless the paint needs one viewport", () => {
  const bounds = (x: number) => ({ x, y: 0, width: 1, height: 1 });
  expect(drawingWarpPaintGroups([0, 1], () => true, bounds)).toEqual([[0], [1]]);
  expect(drawingWarpPaintGroups([0, 1], () => true, bounds, () => true)).toEqual([[0, 1]]);
});
