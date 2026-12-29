import { expect, it } from "vitest";
import { layerRange, reorder } from "./layers";
import { createItem } from "./objects";
import type { Item } from "./types";

/** @param id - Local test identity. @returns A shape with its original ordering hint. */
function shape(id: string): Item {
  return { ...createItem("rectangle", { x: 0, y: 0 }), id, index: id };
}

it("advances each selected run past a logical neighbour without reversing labels or moving tombstones", () => {
  const stack = [
    shape("a"),
    shape("b"),
    { ...shape("deleted"), isDeleted: true },
    { ...shape("paper"), groupIds: ["g"] },
    { ...shape("label"), type: "text", containerId: "paper" },
    { ...shape("tape"), groupIds: ["g"] },
    shape("c"),
    shape("d")
  ];
  const selected = new Set(["a", "b", "c"]);
  const raised = reorder(stack, selected, "raise");
  expect(raised.map(item => item.id)).toEqual(["paper", "label", "deleted", "tape", "a", "b", "d", "c"]);
  expect(raised[2]).toBe(stack[2]);
  expect(raised[0]?.index).toBeUndefined();
  expect(stack[0]?.index).toBe("a");
  expect(reorder(raised, selected, "lower").map(item => item.id)).toEqual(stack.map(item => item.id));
});

it("keeps front and back stable and treats repeated operations as no-ops", () => {
  const stack = ["a", "b", "c", "d"].map(shape);
  const ids = new Set(["d", "b"]);
  const front = reorder(stack, ids, "front"),
    back = reorder(stack, ids, "back");
  expect(front.map(item => item.id)).toEqual(["a", "c", "b", "d"]);
  expect(back.map(item => item.id)).toEqual(["b", "d", "a", "c"]);
  expect(reorder(front, ids, "raise")).toBe(front);
  expect(reorder(back, ids, "back")).toBe(back);
  expect(layerRange(stack, new Set(stack.map(item => item.id)))).toEqual({ up: false, down: false });
});
