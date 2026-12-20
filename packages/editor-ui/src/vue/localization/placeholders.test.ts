import { describe, expect, it } from "vitest";
import { createEnglishMessageLookup } from "./templates";
import { defineEditorWorkspaceLanguage } from "./workspace";
import { fillPlaceholders } from "./placeholders";

describe("fillPlaceholders", () => {
  it("chooses the singular noun only for one", () => {
    const copy = "Found {0:match|matches} on {1:page|pages}.";
    expect(fillPlaceholders(copy, index => ["1", "3"][index])).toBe("Found 1 match on 3 pages.");
    expect(fillPlaceholders(copy, index => ["0", "1"][index])).toBe("Found 0 matches on 1 page.");
  });

  it("keeps placeholders without a value as written", () => {
    expect(fillPlaceholders("{0} of {1:page|pages}", index => index === 0 ? "2" : undefined)).toBe("2 of {1:page|pages}");
  });

  it("applies to values passed in and to finished messages", () => {
    const english = new Map([["共 {0} 处匹配结果", "{0:match|matches} in total"]]);
    const { text } = defineEditorWorkspaceLanguage(english);
    expect(text("en", "共 {0} 处匹配结果", 1)).toBe("1 match in total");
    expect(text("en", "共 {0} 处匹配结果", 4)).toBe("4 matches in total");
    expect(createEnglishMessageLookup(english)("共 1 处匹配结果")).toBe("1 match in total");
    expect(text("zh-CN", "共 {0} 处匹配结果", 1)).toBe("共 1 处匹配结果");
  });
});
