import { describe, expect, it } from "vitest";
import { describeCommand, getCommandDescription } from "./description";

describe("shared command descriptions", () => {
  it("keeps independent descriptions when the same implementation has several public meanings", () => {
    /** @param amount - Increment. @returns Receiver-aware total. */
    function run(this: { base: number }, amount: number): number { return this.base + amount; }
    const first = describeCommand(run, { description: "first" });
    const second = describeCommand(run, { description: "second" });
    expect(first.call({ base: 7 }, 3)).toBe(10);
    expect(getCommandDescription(first)).toEqual({ description: "first" });
    expect(getCommandDescription(second)).toEqual({ description: "second" });
    expect(getCommandDescription(run)).toBeUndefined();
    expect(Object.isFrozen(getCommandDescription(first))).toBe(true);
    expect(Object.keys(first)).toEqual([]);
  });
});
