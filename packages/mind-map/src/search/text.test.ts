import { describe, expect, it } from "vitest";
import { findMindMapText, mindMapWholeWordAvailable } from "./text";

/** @param text - Value. @param query - Query text. @param options - Matching options. @returns Matched substrings with offsets. */
const find = (text: string, query: string, options: { caseSensitive?: boolean; wholeWord?: boolean } = {}) =>
  findMindMapText(text, { text: query, ...options }).map(({ start, end }) => [start, end, text.slice(start, end)]);

describe("literal value matching", () => {
  it("ignores case unless asked, and never trims or matches an empty query", () => {
    expect(find("Plan plan PLAN", "plan")).toEqual([[0, 4, "Plan"], [5, 9, "plan"], [10, 14, "PLAN"]]);
    expect(find("Plan plan PLAN", "plan", { caseSensitive: true })).toEqual([[5, 9, "plan"]]);
    expect(find("a b", " ")).toEqual([[1, 2, " "]]);
    expect(find("abc", "")).toEqual([]);
  });

  it("finds non-overlapping matches left to right", () => {
    expect(find("aaaa", "aa")).toEqual([[0, 2, "aa"], [2, 4, "aa"]]);
    expect(find("aaa", "aa")).toEqual([[0, 2, "aa"]]);
  });

  it("never splits an emoji, a joined sequence, a flag or a combining mark", () => {
    expect(find("👍🏽 and 👍", "👍")).toEqual([[9, 11, "👍"]]);
    expect(find("👨‍👩‍👧", "👩")).toEqual([]);
    expect(find("🇨🇳🇯🇵", "🇳🇯")).toEqual([]);
    expect(find("e\u0301 e", "e")).toEqual([[3, 4, "e"]]);
    expect(find("e\u0301 e", "e\u0301")).toEqual([[0, 2, "e\u0301"]]);
  });

  it("maps case folding that changes length back to whole code points", () => {
    expect(find("İstanbul", "i")).toEqual([]);
    expect(find("İstanbul", "stan")).toEqual([[1, 5, "stan"]]);
    expect(find("ÉCOLE", "école")).toEqual([[0, 5, "ÉCOLE"]]);
  });

  it("matches whole words by letters and digits, retrying after a rejected start", () => {
    expect(find("cat concat cat. cat2", "cat", { wholeWord: true })).toEqual([[0, 3, "cat"], [11, 14, "cat"]]);
    expect(find("xcat cat", "cat", { wholeWord: true })).toEqual([[5, 8, "cat"]]);
    expect(find("𝒜cat cat", "cat", { wholeWord: true })).toEqual([[6, 9, "cat"]]);
  });

  it("does not apply whole words to East Asian queries", () => {
    expect(mindMapWholeWordAvailable("计划")).toBe(false);
    expect(mindMapWholeWordAvailable("plan")).toBe(true);
    expect(find("计划和计划书", "计划", { wholeWord: true })).toEqual([[0, 2, "计划"], [3, 5, "计划"]]);
  });
});
