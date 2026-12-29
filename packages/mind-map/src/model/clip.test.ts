import { expect, it } from "vitest";
import { clipMindMapText } from "./clip";

it("clips text to whole grapheme clusters within the budget", () => {
  expect(clipMindMapText("abc", 3)).toBe("abc");
  expect(clipMindMapText("ab😀", 3)).toBe("ab");
  expect(clipMindMapText("a👍🏽", 4)).toBe("a");
  expect(clipMindMapText("ae\u0301", 2)).toBe("a");
  expect(clipMindMapText("中文字", 2)).toBe("中文");
});
