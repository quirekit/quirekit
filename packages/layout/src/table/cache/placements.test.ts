import { describe, expect, it } from "vitest";
import { QuireTablePlacementCache } from "./placements";

/** @param source - Table source. @returns Request at one height, made from the given other facts. */
function requests(source: object) {
  return (y: number, conditions: readonly unknown[] = ["same"]) => ({ source, conditions, origin: { x: 0, y } });
}

describe("QuireTablePlacementCache", () => {
  it("keeps the layout of every height tried in turn", () => {
    const cache = new QuireTablePlacementCache<string>();
    const at = requests({});
    for (const y of [10, 30, 20]) cache.write(at(y), `y${y}`);

    for (let turn = 0; turn < 3; turn += 1) expect([10, 30, 20].map(y => cache.read(at(y)))).toEqual(["y10", "y30", "y20"]);
    expect(cache.read({ ...at(10), origin: { x: 1, y: 10 } })).toBeUndefined();
    expect(cache.read(requests({})(10))).toBeUndefined();
  });

  it("drops every layout once the table is laid out from other conditions", () => {
    const cache = new QuireTablePlacementCache<string>();
    const at = requests({});
    cache.write(at(10), "old");
    cache.write(at(20), "old");

    expect(cache.read(at(10, ["wider"]))).toBeUndefined();
    cache.write(at(10, ["wider"]), "new");
    expect(cache.read(at(10, ["wider"]))).toBe("new");
    expect([10, 20].map(y => cache.read(at(y)))).toEqual([undefined, undefined]);
  });

  it("drops the height used longest ago past its limit", () => {
    const cache = new QuireTablePlacementCache<number>(2);
    const at = requests({});
    cache.write(at(1), 1);
    cache.write(at(2), 2);
    cache.read(at(1));
    cache.write(at(3), 3);

    expect([1, 2, 3].map(y => cache.read(at(y)))).toEqual([1, undefined, 3]);
  });
});
