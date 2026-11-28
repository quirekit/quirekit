import { describe, expect, it } from "vitest";
import { decodeSourceText, encodeSourceCdata, encodeSourceText } from "./codec";
import { decodeSourceEntities } from "../xml/tokens";

/** @param text - Authored text. @returns Text read back from its written character data. */
function roundTrip(text: string): string {
  return decodeSourceText(decodeSourceEntities(encodeSourceText(text)));
}

describe("TextCode character data", () => {
  it("writes spaces as spaces, because readers show a hexadecimal escape for them literally", () => {
    expect(encodeSourceText("QuireKit OFD 编辑器")).toBe("QuireKit OFD 编辑器");
    expect(encodeSourceText("第 1 页")).not.toContain("\\");
  });

  it("carries edge spaces and line controls as character references that parsers keep", () => {
    expect(encodeSourceText(" 页 共 ")).toBe("&#x20;页 共&#x20;");
    expect(encodeSourceText("  ")).toBe("&#x20;&#x20;");
    expect(encodeSourceText("a\tb\nc\rd")).toBe("a&#x9;b&#xA;c&#xD;d");
    expect(encodeSourceCdata(" 页 ")).toBe(" 页 ");
  });

  it("escapes only what XML cannot carry and a backslash that would read back as an escape", () => {
    expect(encodeSourceText("a\\b")).toBe("a\\b");
    expect(encodeSourceText("\\0041")).toBe("\\005c0041");
    expect(encodeSourceText("\u0001")).toBe("\\0001");
    expect(encodeSourceText("A & <B>")).toBe("A &amp; &lt;B&gt;");
  });

  it("reads back every form it writes and the escapes of earlier files", () => {
    for (const text of [" 页 共 ", "a\tb\nc\rd", "a\\b", "\\0041", "\u0001", "A & <B> 😀", "C:\\dir\\file", ""]) {
      expect(roundTrip(text)).toBe(text);
    }
    expect(decodeSourceText("第\\0020页\\4e2d")).toBe("第 页中");
    expect(decodeSourceText("a\\b\\xyz")).toBe("a\\b\\xyz");
  });
});
