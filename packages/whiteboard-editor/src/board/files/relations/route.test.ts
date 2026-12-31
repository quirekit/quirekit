import { expect, it } from "vitest";
import { type CardBox, labelBox, pathPoint, relationPath, relationRoutes } from "./route";

/** @param id - Card. @param x - Left. @param y - Top. @returns A default-sized card. */
function card(id: string, x: number, y: number): CardBox {
  return { id, box: { x, y, width: 272, height: 120 } };
}

it("leaves and enters the facing sides, wherever the using file is placed", () => {
  const box = card("a", 0, 0).box;
  const ends = (x: number, y: number) => {
    const points = relationPath(box, card("b", x, y).box);
    return [points[0], points[3]];
  };
  expect(ends(500, 40)).toEqual([{ x: 272, y: 60 }, { x: 500, y: 100 }]);
  expect(ends(-500, 0)).toEqual([{ x: 0, y: 60 }, { x: -228, y: 60 }]);
  expect(ends(20, 300)).toEqual([{ x: 136, y: 120 }, { x: 156, y: 300 }]);
  expect(ends(0, -400)).toEqual([{ x: 136, y: 0 }, { x: 136, y: -280 }]);
  // Another column keeps its side entry, however far down the card is.
  expect(ends(400, 900)).toEqual([{ x: 272, y: 60 }, { x: 400, y: 960 }]);
  // Overlapping cards still get a finite path.
  for (const p of relationPath(box, box)) expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
  expect(pathPoint(relationPath(box, card("b", 472, 0).box), 0.5)).toEqual({ x: 372, y: 60 });
});

it("connects every using card to its nearest source and skips files missing from the page", () => {
  const cards = new Map([
    ["price", [card("p1", 0, 0), card("p2", 2000, 0)]],
    ["bid", [card("b1", 400, 0), card("b2", 2400, 0)]]
  ]);
  const routes = relationRoutes(cards, [
    { id: "r1", from: "price", to: "bid" },
    { id: "r2", from: "gone", to: "bid" },
    { id: "r3", from: "bid", to: "gone" },
    { id: "r4", from: "bid", to: "bid" }
  ]);
  expect(routes.map(route => route.cards)).toEqual([["p1", "b1"], ["p2", "b2"]]);
  expect(new Set(routes.map(route => route.key)).size).toBe(2);
});

it("keeps a label off the cards and labels its line passes", () => {
  const points = relationPath(card("a", 0, 0).box, card("b", 1200, 0).box), size = { width: 60, height: 26 };
  const middle = labelBox(points, [], [], size);
  expect(middle).toEqual({ x: 706, y: 47, ...size });
  const between = card("c", 600, 0).box, clear = labelBox(points, [between], [], size);
  expect(clear.x + 60 <= between.x || clear.x >= between.x + between.width).toBe(true);
  expect(Math.abs(labelBox(points, [], [middle], size).x - middle.x)).toBeGreaterThanOrEqual(60);
  // A fully covered path still shows its label.
  expect(labelBox(points, [{ x: 0, y: 0, width: 2000, height: 200 }], [], size)).toEqual(middle);
});

it("covers as little as possible when a gap is narrower than the label", () => {
  const points = relationPath(card("a", 0, 0).box, card("b", 700, 0).box), wall = { x: 330, y: 0, width: 340, height: 120 };
  const box = labelBox(points, [card("a", 0, 0).box, wall, card("b", 700, 0).box], [], { width: 60, height: 26 });
  expect(box.x + 60 < 400 || box.x > 610).toBe(true);
});
