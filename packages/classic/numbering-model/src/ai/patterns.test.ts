import { expect, it } from "vitest";
import { parseWordListAiPattern, writeWordListAiPattern } from "./patterns";
import type { WordNumberingLevel } from "../types";

it("reads custom markers into level formats and writes them back", () => {
  expect(parseWordListAiPattern("1.1.", 1)).toEqual({ kind: "number", format: "decimal", text: "%1.%2." });
  expect(parseWordListAiPattern("第一章", 0)).toEqual({ kind: "number", format: "chineseCounting", text: "第%1章" });
  expect(parseWordListAiPattern("Article 1", 0)).toEqual({ kind: "number", format: "decimal", text: "Article %1" });
  expect(parseWordListAiPattern("1.1.1", 1)).toBeUndefined();
  expect(parseWordListAiPattern("★", 0)).toEqual({ kind: "bullet", format: "bullet", text: "★" });
  const level = { level: 1, format: "decimal", text: "%1.%2." } as WordNumberingLevel;
  expect(writeWordListAiPattern(level)).toBe("1.1.");
  expect(writeWordListAiPattern({ level: 0, format: "chineseCounting", text: "第%1章" } as WordNumberingLevel)).toBe("第一章");
});
