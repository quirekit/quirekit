import { describe, expect, it } from "vitest";
import { shiftQuireDocumentNodeIdIndex } from "@quirekit/layout/identity";

describe("node identity index", () => {
  it("moves the trailing child index and keeps the path before it", () => {
    expect(shiftQuireDocumentNodeIdIndex("paragraph-12", 1)).toBe("paragraph-13");
    expect(shiftQuireDocumentNodeIdIndex("wordParagraph-2-40", -3)).toBe("wordParagraph-2-37");
    expect(shiftQuireDocumentNodeIdIndex("list-item-0-9", 1)).toBe("list-item-0-10");
    expect(shiftQuireDocumentNodeIdIndex("paragraph-12", 0)).toBe("paragraph-12");
  });

  it("rejects an identity without a child index or an index that would turn negative", () => {
    expect(() => shiftQuireDocumentNodeIdIndex("body", 1)).toThrow(RangeError);
    expect(() => shiftQuireDocumentNodeIdIndex("paragraph-", 1)).toThrow(RangeError);
    expect(() => shiftQuireDocumentNodeIdIndex("paragraph-2", -3)).toThrow(RangeError);
  });
});
