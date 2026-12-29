import { describe, expect, it } from "vitest";
import { formatNumber } from "./format";

describe("Word numbering counter formats", () => {
  it("formats decimal-zero and WPS enclosed-circle boundaries", () => {
    expect(formatNumber("decimalZero", 1)).toBe("01");
    expect(formatNumber("decimalZero", 9)).toBe("09");
    expect(formatNumber("decimalZero", 10)).toBe("10");
    expect(formatNumber("decimalEnclosedCircleChinese", 1)).toBe("①");
    expect(formatNumber("decimalEnclosedCircleChinese", 10)).toBe("⑩");
    expect(formatNumber("decimalEnclosedCircleChinese", 11)).toBe("11");
  });

  it("formats subtractive Roman values with stable case and bounded cycling", () => {
    expect(formatNumber("upperRoman", 4)).toBe("IV");
    expect(formatNumber("upperRoman", 49)).toBe("XLIX");
    expect(formatNumber("lowerRoman", 944)).toBe("cmxliv");
    expect(formatNumber("upperRoman", 32_768)).toBe("I");
  });

  it("uses Word repeated-letter numbering instead of spreadsheet columns", () => {
    expect(formatNumber("upperLetter", 1)).toBe("A");
    expect(formatNumber("upperLetter", 26)).toBe("Z");
    expect(formatNumber("upperLetter", 27)).toBe("AA");
    expect(formatNumber("upperLetter", 28)).toBe("BB");
    expect(formatNumber("lowerLetter", 52)).toBe("zz");
    expect(formatNumber("lowerLetter", 53)).toBe("aaa");
    expect(formatNumber("lowerLetter", 781)).toBe("a");
  });

  it("formats the audited Chinese counting families without decimal approximation", () => {
    expect(formatNumber("chineseCounting", 1)).toBe("一");
    expect(formatNumber("chineseCounting", 10)).toBe("十");
    expect(formatNumber("chineseCounting", 11)).toBe("十一");
    expect(formatNumber("chineseCounting", 20)).toBe("二十");
    expect(formatNumber("chineseCounting", 100)).toBe("一○○");
    expect(formatNumber("chineseCounting", 101)).toBe("一○一");

    expect(formatNumber("chineseCountingThousand", 10)).toBe("十");
    expect(formatNumber("chineseCountingThousand", 101)).toBe("一百○一");
    expect(formatNumber("chineseCountingThousand", 1001)).toBe("一千○一");
    expect(formatNumber("chineseCountingThousand", 10_000)).toBe("一万");
    expect(formatNumber("chineseCountingThousand", 100_000))
      .toBe("一十万");

    expect(formatNumber("chineseLegalSimplified", 10)).toBe("壹拾");
    expect(formatNumber("chineseLegalSimplified", 101)).toBe("壹佰零壹");
    expect(formatNumber("chineseLegalSimplified", 1001)).toBe("壹仟零壹");
    expect(formatNumber("chineseLegalSimplified", 10_000)).toBe("壹萬");
  });

  it("formats the audited Japanese and zodiac boundaries", () => {
    expect(formatNumber("japaneseCounting", 10)).toBe("十");
    expect(formatNumber("japaneseCounting", 101)).toBe("百一");
    expect(formatNumber("japaneseCounting", 1001)).toBe("千一");
    expect(formatNumber("japaneseCounting", 10_000)).toBe("一万");
    expect(formatNumber("japaneseCounting", 1_000_000))
      .toBe("");

    expect(formatNumber("ideographZodiac", 1)).toBe("子");
    expect(formatNumber("ideographZodiac", 12)).toBe("亥");
    expect(formatNumber("ideographZodiac", 13)).toBe("13");
  });

  it("formats deterministic enclosed and decimal-width families", () => {
    expect(formatNumber("decimalEnclosedCircle", 1)).toBe("①");
    expect(formatNumber("decimalEnclosedCircle", 20)).toBe("⑳");
    expect(formatNumber("decimalEnclosedCircle", 21)).toBe("21");
    expect(formatNumber("decimalEnclosedFullstop", 1)).toBe("⒈");
    expect(formatNumber("decimalEnclosedFullstop", 20)).toBe("⒛");
    expect(formatNumber("decimalEnclosedParen", 1)).toBe("⑴");
    expect(formatNumber("decimalEnclosedParen", 20)).toBe("⒇");
    expect(formatNumber("decimalFullWidth", 120)).toBe("１２０");
    expect(formatNumber("decimalFullWidth2", 907)).toBe("９０７");
    expect(formatNumber("decimalHalfWidth", 120)).toBe("120");
  });

  it("formats deterministic ideograph, hexadecimal, dash, and empty families", () => {
    expect(formatNumber("ideographEnclosedCircle", 1)).toBe("㈠");
    expect(formatNumber("ideographEnclosedCircle", 10)).toBe("㈩");
    expect(formatNumber("ideographEnclosedCircle", 11)).toBe("11");
    expect(formatNumber("ideographTraditional", 1)).toBe("甲");
    expect(formatNumber("ideographTraditional", 10)).toBe("癸");
    expect(formatNumber("ideographTraditional", 11)).toBe("11");
    expect(formatNumber("ideographZodiacTraditional", 1)).toBe("甲子");
    expect(formatNumber("ideographZodiacTraditional", 60)).toBe("癸亥");
    expect(formatNumber("ideographZodiacTraditional", 61)).toBe("甲子");
    expect(formatNumber("hex", 15)).toBe("F");
    expect(formatNumber("hex", 65_535)).toBe("FFFF");
    expect(formatNumber("hex", 65_536)).toBe("");
    expect(formatNumber("numberInDash", 12)).toBe("- 12 -");
    expect(formatNumber("none", 12)).toBe("");
  });

  it("rejects counters outside the validated canonical domain", () => {
    expect(() => formatNumber("decimal", -1)).toThrow(RangeError);
    expect(() => formatNumber("decimal", 1.5)).toThrow(RangeError);
  });
});
