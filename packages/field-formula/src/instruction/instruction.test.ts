import { describe, expect, it } from "vitest";
import { applyFieldTextCase, fieldNumberFormatSwitch, formatFieldInstruction, parseFieldInstruction, readFieldNumberFormat, readFieldSwitch, renderFieldNumber } from "./index";

describe("field instructions", () => {
  it("splits name, arguments, flags and valued switches", () => {
    expect(parseFieldInstruction('seq "图 表" \\* ROMAN \\s 1 \\h', { valued: ["s"] }))
      .toEqual({ name: "SEQ", args: ["图 表"], switches: [{ name: "*", value: "ROMAN" }, { name: "s", value: "1" }, { name: "h" }] });
    expect(parseFieldInstruction("PAGEREF _qk_toc_1 \\h")).toEqual({ name: "PAGEREF", args: ["_qk_toc_1"], switches: [{ name: "h" }] });
  });

  it("rejects malformed codes and valued switches without a value", () => {
    expect(parseFieldInstruction("")).toBeUndefined();
    expect(parseFieldInstruction('"PAGE"')).toBeUndefined();
    expect(parseFieldInstruction("PAGE \\*")).toBeUndefined();
    expect(parseFieldInstruction("SEQ 图 \\s \\h", { valued: ["s"] })).toBeUndefined();
  });

  it("writes codes back and reads them unchanged", () => {
    const parsed = { name: "SEQ", args: ["图 表"], switches: [{ name: "*", value: "roman" }, { name: "s", value: "2" }] };
    const code = formatFieldInstruction(parsed);
    expect(code).toBe('SEQ "图 表" \\* roman \\s 2');
    expect(parseFieldInstruction(code, { valued: ["s"] })).toEqual(parsed);
    expect(formatFieldInstruction({ name: "DOCPROPERTY", args: [""], switches: [] })).toBe('DOCPROPERTY ""');
  });

  it("lets the last occurrence of a switch win", () => {
    const parsed = parseFieldInstruction("PAGE \\* ROMAN \\* arabic \\h")!;
    expect(readFieldSwitch(parsed, "*")).toBe("arabic");
    expect(readFieldSwitch(parsed, "h")).toBe(true);
    expect(readFieldSwitch(parsed, "@")).toBeUndefined();
  });
});

describe("field numbering formats", () => {
  it("maps switch spellings to formats and back", () => {
    expect(readFieldNumberFormat("ROMAN")).toBe("upper-roman");
    expect(readFieldNumberFormat("roman")).toBe("lower-roman");
    expect(readFieldNumberFormat("alphabetic")).toBe("lower-letter");
    expect(readFieldNumberFormat("Upper")).toBeUndefined();
    expect(fieldNumberFormatSwitch("lower-roman")).toBe("roman");
    expect(readFieldNumberFormat(fieldNumberFormatSwitch("upper-letter"))).toBe("upper-letter");
  });

  it("renders numbers in each format", () => {
    expect(renderFieldNumber(14, "upper-roman")).toBe("XIV");
    expect(renderFieldNumber(4, "lower-roman")).toBe("iv");
    expect(renderFieldNumber(28, "upper-letter")).toBe("BB");
    expect(renderFieldNumber(2, "lower-letter")).toBe("b");
    expect(renderFieldNumber(10, "chinese")).toBe("十");
    expect(renderFieldNumber(105, "chinese")).toBe("一百零五");
    expect(renderFieldNumber(0, "upper-roman")).toBe("0");
    expect(renderFieldNumber(7)).toBe("7");
  });
});

it("applies text-case switches and ignores numbering values", () => {
  expect(applyFieldTextCase("quire kit", "Upper")).toBe("QUIRE KIT");
  expect(applyFieldTextCase("Quire KIT", "Lower")).toBe("quire kit");
  expect(applyFieldTextCase("quire kit", "Caps")).toBe("Quire Kit");
  expect(applyFieldTextCase("quire kit", "FirstCap")).toBe("Quire kit");
  expect(applyFieldTextCase("quire", "ROMAN")).toBe("quire");
});
