import { expect, it } from "vitest";
import { createQuirePageFeedbackCycle } from "./cycle";

const at = (x: number) => new Map([["box", { pageIndex: 0, x, y: 10 }]]);

it("pins an object that swings back and returns the repeat that pinning cannot break", () => {
  const cycle = createQuirePageFeedbackCycle<string>();
  expect(cycle.observe("a", at(100), "a")).toBeUndefined();
  expect(cycle.observe("b", at(300), "b")).toBeUndefined();
  expect(cycle.observe("c", at(110), "c")).toBeUndefined();
  expect(cycle.pins?.get("box")).toEqual({ pageIndex: 0, x: 110, y: 10 });
  expect(cycle.observe("d", at(110), "d")).toBeUndefined();
  expect(cycle.observe("e", at(110), "e")).toBeUndefined();
  expect(cycle.observe("d", at(110), "d2")).toEqual(["d", "e", "d2"]);
});
