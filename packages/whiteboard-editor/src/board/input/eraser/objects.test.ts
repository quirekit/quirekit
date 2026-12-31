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

it("leaves a file card and what it covers, and still erases the ink on it", () => {
  const below = { ...createItem("rectangle", { x: 0, y: 0 }), width: 200, height: 100 };
  const card = { ...createItem("rectangle", { x: 0, y: 0 }), width: 200, height: 100,
    customData: { quirekitKind: "file", reference: { namespace: "docs", fileId: "a" } } };
  const note = mark(100), beside = { ...createItem("rectangle", { x: 300, y: -50 }), width: 60, height: 100 };
  const removed = new Set<string>();
  eraseObjects([below, card, note, beside], [{ x: -20, y: 10 }, { x: 340, y: 10 }], 7, 1, removed);
  expect(removed).toEqual(new Set([note.id, beside.id]));
});
