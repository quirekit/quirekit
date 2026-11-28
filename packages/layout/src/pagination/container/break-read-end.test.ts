import { describe, expect, it } from "vitest";
import { findQuireMeasuredBreakReadEnd } from "./break-read-end";
import type { QuireMeasuredContainerItem } from "./types";

/**
 * @param groups - Group of each item; a trailing `>` marks a keep-with-next group.
 * @returns One 10px item per entry.
 */
function items(groups: readonly string[]): QuireMeasuredContainerItem[] {
  return groups.map((group, index) => ({
    id: `item-${index}`, range: { from: index, to: index + 1 }, height: 10,
    group: group.replace(">", ""), ...(group.endsWith(">") ? { keepWithNext: true } : {})
  }));
}

describe("items a page break may have read", () => {
  it("reads as many lines of the group that did not fit as widow and orphan control count", () => {
    expect(findQuireMeasuredBreakReadEnd(items(["a", "b", "b", "b", "c"]), 1)).toBe(2);
    expect(findQuireMeasuredBreakReadEnd(items(["a", "b", "b", "b", "c"]), 1, 2)).toBe(3);
    // The count never leaves the group, also when the break falls inside it.
    expect(findQuireMeasuredBreakReadEnd(items(["a", "b", "b", "b", "c"]), 2, 3)).toBe(4);
    const own = items(["a", "b", "b", "b", "b"]).map(item => ({ ...item, groupWidows: 3 }));
    expect(findQuireMeasuredBreakReadEnd(own, 1)).toBe(4);
  });

  it("reads a kept-together group whole", () => {
    const kept = items(["a", "b", "b", "b", "c"]).map(item => item.group === "b" ? { ...item, keepTogether: true } : item);
    expect(findQuireMeasuredBreakReadEnd(kept, 1)).toBe(4);
  });

  it("follows groups chained by keep-with-next and counts the lines of the group behind them", () => {
    expect(findQuireMeasuredBreakReadEnd(items(["a", "h>", "h>", "i>", "p", "p", "p", "q"]), 1, 2)).toBe(6);
  });

  it("reads a single ungrouped item and stops at the container end", () => {
    const plain: QuireMeasuredContainerItem[] = [0, 1, 2].map(index => ({ id: `item-${index}`, range: { from: index, to: index + 1 }, height: 10 }));
    expect(findQuireMeasuredBreakReadEnd(plain, 1)).toBe(2);
    expect(findQuireMeasuredBreakReadEnd(plain, 3)).toBe(3);
    expect(findQuireMeasuredBreakReadEnd(items(["a", "h>"]), 1)).toBe(2);
  });
});
