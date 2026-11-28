import { describe, expect, it } from "vitest";
import { formatTextCounter } from "./format";

describe("Word numbering counter formats", () => {
  it("formats decimal-zero and WPS enclosed-circle boundaries", () => {
    expect(formatTextCounter("decimalZero", 1)).toBe("01");
    expect(formatTextCounter("decimalZero", 9)).toBe("09");
    expect(formatTextCounter("decimalZero", 10)).toBe("10");
    expect(formatTextCounter("decimalEnclosedCircleChinese", 1)).toBe("①");
    expect(formatTextCounter("decimalEnclosedCircleChinese", 10)).toBe("⑩");
    expect(formatTextCounter("decimalEnclosedCircleChinese", 11)).toBe("11");
  });

  it("formats subtractive Roman values with stable case and bounded cycling", () => {
    expect(formatTextCounter("upperRoman", 4)).toBe("IV");
    expect(formatTextCounter("upperRoman", 49)).toBe("XLIX");
    expect(formatTextCounter("lowerRoman", 944)).toBe("cmxliv");
    expect(formatTextCounter("upperRoman", 32_768)).toBe("I");
  });

  it("uses Word repeated-letter numbering instead of spreadsheet columns", () => {
    expect(formatTextCounter("upperLetter", 1)).toBe("A");
    expect(formatTextCounter("upperLetter", 26)).toBe("Z");
    expect(formatTextCounter("upperLetter", 27)).toBe("AA");
    expect(formatTextCounter("upperLetter", 28)).toBe("BB");
    expect(formatTextCounter("lowerLetter", 52)).toBe("zz");
    expect(formatTextCounter("lowerLetter", 53)).toBe("aaa");
    expect(formatTextCounter("lowerLetter", 781)).toBe("a");
  });

  it("formats the audited Chinese counting families without decimal approximation", () => {
    expect(formatTextCounter("chineseCounting", 1)).toBe("一");
    expect(formatTextCounter("chineseCounting", 10)).toBe("十");
    expect(formatTextCounter("chineseCounting", 11)).toBe("十一");
    expect(formatTextCounter("chineseCounting", 20)).toBe("二十");
    expect(formatTextCounter("chineseCounting", 100)).toBe("一○○");
    expect(formatTextCounter("chineseCounting", 101)).toBe("一○一");

    expect(formatTextCounter("chineseCountingThousand", 10)).toBe("十");
    expect(formatTextCounter("chineseCountingThousand", 101)).toBe("一百○一");
    expect(formatTextCounter("chineseCountingThousand", 1001)).toBe("一千○一");
    expect(formatTextCounter("chineseCountingThousand", 10_000)).toBe("一万");
    expect(formatTextCounter("chineseCountingThousand", 100_000))
      .toBe("一十万");

    expect(formatTextCounter("chineseLegalSimplified", 10)).toBe("壹拾");
    expect(formatTextCounter("chineseLegalSimplified", 101)).toBe("壹佰零壹");
    expect(formatTextCounter("chineseLegalSimplified", 1001)).toBe("壹仟零壹");
    expect(formatTextCounter("chineseLegalSimplified", 10_000)).toBe("壹萬");
  });

  it("formats the audited Japanese and zodiac boundaries", () => {
    expect(formatTextCounter("japaneseCounting", 10)).toBe("十");
    expect(formatTextCounter("japaneseCounting", 101)).toBe("百一");
    expect(formatTextCounter("japaneseCounting", 1001)).toBe("千一");
    expect(formatTextCounter("japaneseCounting", 10_000)).toBe("一万");
    expect(formatTextCounter("japaneseCounting", 1_000_000))
      .toBe("");

    expect(formatTextCounter("ideographZodiac", 1)).toBe("子");
    expect(formatTextCounter("ideographZodiac", 12)).toBe("亥");
    expect(formatTextCounter("ideographZodiac", 13)).toBe("13");
  });

  it("formats deterministic enclosed and decimal-width families", () => {
    expect(formatTextCounter("decimalEnclosedCircle", 1)).toBe("①");
    expect(formatTextCounter("decimalEnclosedCircle", 20)).toBe("⑳");
    expect(formatTextCounter("decimalEnclosedCircle", 21)).toBe("21");
    expect(formatTextCounter("decimalEnclosedFullstop", 1)).toBe("⒈");
    expect(formatTextCounter("decimalEnclosedFullstop", 20)).toBe("⒛");
    expect(formatTextCounter("decimalEnclosedParen", 1)).toBe("⑴");
    expect(formatTextCounter("decimalEnclosedParen", 20)).toBe("⒇");
    expect(formatTextCounter("decimalFullWidth", 120)).toBe("１２０");
    expect(formatTextCounter("decimalFullWidth2", 907)).toBe("９０７");
    expect(formatTextCounter("decimalHalfWidth", 120)).toBe("120");
  });

  it("formats deterministic ideograph, hexadecimal, dash, and empty families", () => {
    expect(formatTextCounter("ideographEnclosedCircle", 1)).toBe("㈠");
    expect(formatTextCounter("ideographEnclosedCircle", 10)).toBe("㈩");
    expect(formatTextCounter("ideographEnclosedCircle", 11)).toBe("11");
    expect(formatTextCounter("ideographTraditional", 1)).toBe("甲");
    expect(formatTextCounter("ideographTraditional", 10)).toBe("癸");
    expect(formatTextCounter("ideographTraditional", 11)).toBe("11");
    expect(formatTextCounter("ideographZodiacTraditional", 1)).toBe("甲子");
    expect(formatTextCounter("ideographZodiacTraditional", 60)).toBe("癸亥");
    expect(formatTextCounter("ideographZodiacTraditional", 61)).toBe("甲子");
    expect(formatTextCounter("hex", 15)).toBe("F");
    expect(formatTextCounter("hex", 65_535)).toBe("FFFF");
    expect(formatTextCounter("hex", 65_536)).toBe("");
    expect(formatTextCounter("numberInDash", 12)).toBe("- 12 -");
    expect(formatTextCounter("none", 12)).toBe("");
  });

  it("rejects counters outside the validated canonical domain", () => {
    expect(() => formatTextCounter("decimal", -1)).toThrow(RangeError);
    expect(() => formatTextCounter("decimal", 1.5)).toThrow(RangeError);
  });
});
