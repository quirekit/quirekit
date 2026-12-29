import { expect, test } from "vitest";
import { boxOf, hit, pick } from "./geometry";
import { createItem } from "./objects";
import type { Item } from "./types";
import { candidates } from "./spatial";

test("5000 native shapes keep precise hit order while repeated panning uses local candidates", () => {
  const items: Item[] = Array.from({ length: 5000 }, (_, i) => ({
    ...createItem("rectangle", { x: (i % 100) * 230, y: Math.floor(i / 100) * 200 }),
    angle: (i % 5) * 0.1
  }));
  items.unshift({ ...items[0]!, id: "wide", width: 32000 });
  items.push({ ...items[0]!, id: "gone", isDeleted: true });
  const view = { x: 0, y: 0, width: 1180, height: 770 };
  candidates(items, view, boxOf);
  let measured = 0;
  const measure = (item: (typeof items)[number]) => {
    measured++;
    return boxOf(item);
  };
  for (let step = 0; step < 100; step++) {
    const region = { ...view, x: step * 200 };
    const subset = candidates(items, region, measure);
    expect(subset.length).toBeLessThan(60);
    const point = { x: region.x + 26, y: 82 };
    expect(pick(items, point, 6)).toBe([...items].reverse().find((e) => hit(e, point, 6)));
  }
  expect(measured).toBe(5000 + 1);
});
