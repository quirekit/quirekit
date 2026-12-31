import { expect, it } from "vitest";
import { pathPoint } from "./path";
import { type CardBox, connectedCards, labelBox, relationPath, relationRoutes } from "./route";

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

/** @param points - Path. @param box - Card. @returns Whether the path runs behind the card. */
function passes(points: Parameters<typeof pathPoint>[0], box: CardBox["box"]): boolean {
  return Array.from({ length: 101 }, (_, i) => pathPoint(points, i / 100))
    .some(p => p.x > box.x && p.x < box.x + box.width && p.y > box.y && p.y < box.y + box.height);
}

it("goes around a card standing between two connected ones, in a row or a column", () => {
  for (const [x, y] of [[400, 0], [-400, 0], [0, 180], [0, -180]] as const) {
    const middle = card("m", x, y), far = card("b", x * 2, y * 2);
    const cards = new Map([["a", [card("a", 0, 0)]], ["m", [middle]], ["b", [far]]]);
    const [route] = relationRoutes(cards, [{ id: "r", from: "a", to: "b" }]);
    expect(passes(relationPath(card("a", 0, 0).box, far.box), middle.box)).toBe(true);
    expect(passes(route!.points, middle.box)).toBe(false);
  }
  // A clear line is left exactly as it was.
  const clear = new Map([["a", [card("a", 0, 0)]], ["m", [card("m", 400, 600)]], ["b", [card("b", 800, 0)]]]);
  expect(relationRoutes(clear, [{ id: "r", from: "a", to: "b" }])[0]!.points).toEqual(relationPath(card("a", 0, 0).box, card("b", 800, 0).box));
});

it("bows to the open side when another card blocks the nearer one", () => {
  const middle = card("m", 400, 10), above = card("n", 400, -150);
  const cards = new Map([["a", [card("a", 0, 0)]], ["m", [middle]], ["n", [above]], ["b", [card("b", 800, 0)]]]);
  const { points } = relationRoutes(cards, [{ id: "r", from: "a", to: "b" }])[0]!;
  expect(passes(points, middle.box) || passes(points, above.box)).toBe(false);
});

it("collects a whole flow from any of its cards, without files that stand alone", () => {
  const cards = new Map(["data", "report", "bid", "note"].map((id, at) => [id, [card(id, at * 400, 0)]]));
  cards.get("report")!.push(card("report-copy", 0, 400));
  const relations = [{ id: "1", from: "data", to: "report" }, { id: "2", from: "report", to: "bid" }, { id: "3", from: "gone", to: "note" }];
  for (const file of ["data", "report", "bid"])
    expect(connectedCards(cards, relations, file).sort()).toEqual(["bid", "data", "report", "report-copy"]);
  expect(connectedCards(cards, relations, "note")).toEqual(["note"]);
});
