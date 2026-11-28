import { describe, expect, it } from "vitest";
import { canonical, copy, equal } from "./canonical";

describe("canonical JSON", () => {
  it("orders keys, accepts null-prototype objects and detaches copies", () => {
    const bare = Object.assign(Object.create(null) as Record<string, unknown>, { b: 1, a: [true, null] });
    expect(canonical(bare)).toBe('{"a":[true,null],"b":1}');
    expect(equal({ x: 1, y: 2 }, { y: 2, x: 1 })).toBe(true);
    const source = { list: [1] }, detached = copy(source);
    detached.list.push(2); expect(source.list).toEqual([1]);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, new Date(0), undefined, () => 1])("rejects %s", value => {
    expect(() => canonical({ value })).toThrow(/plain JSON/u);
  });
});
