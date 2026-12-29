import { expect, it } from "vitest";
import { createItem, stroke } from "../../model/objects";
import { eraseObjects } from "./objects";

/** @param x - Scene position of a vertical stroke. @returns A thin two-sample stroke. */
function mark(x: number) {
  const p = { x, y: -20 };
  return { ...stroke(createItem("freedraw", p), [p, { x, y: 20 }]), strokeWidth: 1 };
}

it("a two-pixel eraser follows a coalesced turn without cutting the diagonal", () => {
  const a = mark(399.5), b = mark(899.5), missed = mark(599);
  const removed = new Set<string>();
  eraseObjects([a, b, missed], [{ x: 20, y: 0 }, { x: 429, y: 0 }, { x: 600, y: -200 }, { x: 917, y: 10 }], 1, 1, removed);
  expect(removed).toEqual(new Set([a.id, b.id]));
});

it("does not erase locked ink or the support behind a cluster of marks", () => {
  const base = createItem("rectangle", { x: -15, y: -14 });
  const one = mark(4), two = mark(15), locked = { ...mark(2), locked: true };
  const removed = new Set<string>();
  const tap = { x: 9, y: 0 };
  eraseObjects([base, one, two, locked], [tap, tap], 8, 1, removed);
  expect(removed).toEqual(new Set([one.id, two.id]));
});
