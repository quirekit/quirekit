import { describe, expect, it } from "vitest";
import { defineEditorWorkspaceLanguage } from "./workspace";

const { text } = defineEditorWorkspaceLanguage(new Map([
  ["页面", "Page layout"],
  ["缩略图\u0004页面", "Pages"],
  ["第 {0} 页", "Page {0}"],
  ["无法打开文件：{0}", "Cannot open the file: {0}"]
]));

describe("defineEditorWorkspaceLanguage", () => {
  it("shows the Chinese text without its context", () => {
    expect(text("zh-CN", "缩略图\u0004页面")).toBe("页面");
    expect(text("zh-CN", "缩略图\u0004第 {0} 页", 2)).toBe("第 2 页");
  });

  it("translates by context and falls back to the text without context", () => {
    expect(text("en", "缩略图\u0004页面")).toBe("Pages");
    expect(text("en", "页面")).toBe("Page layout");
    expect(text("en", "盖章\u0004页面")).toBe("Page layout");
    expect(text("en", "盖章\u0004第 {0} 页", 3)).toBe("Page 3");
  });

  it("translates finished messages through placeholder entries", () => {
    expect(text("en", "无法打开文件：a.ofd")).toBe("Cannot open the file: a.ofd");
    expect(text("en", "未收录")).toBe("未收录");
  });
});
