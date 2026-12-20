import { describe, expect, it, vi } from "vitest";
import { resolveQuireTextRestartOffset } from "./edit";
import * as offset from "./offset";

describe("text restart after an edit", () => {
  it("skips the suffix probe when the exact insertion is known", () => {
    const probe = vi.spyOn(offset, "findSingleContiguousEditOffsetFromHint");
    try {
      const tail = " more".repeat(5000);
      expect(resolveQuireTextRestartOffset("a word" + tail, "a world" + tail,
        { offset: 5, inserted: 1, deleted: 0 }, 5)).toBe(2);
      expect(probe).not.toHaveBeenCalled();
    } finally {
      probe.mockRestore();
    }
  });

  it("falls back from stale hints and rejects a replacement", () => {
    const stale = { offset: 99, inserted: 1, deleted: 0 };
    expect(resolveQuireTextRestartOffset("a word", "a world", stale, 0)).toBe(2);
    expect(resolveQuireTextRestartOffset("a world", "a word", undefined, 5)).toBe(2);
    expect(resolveQuireTextRestartOffset("a word", "a bird", undefined, 2)).toBeUndefined();
  });
});
