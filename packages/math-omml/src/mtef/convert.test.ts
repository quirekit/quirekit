import { describe, expect, it } from "vitest";
import { content } from "../test-support/word";
import type { OmmlElement } from "../types";
import { convertLegacyEquation } from "./convert";

/** Bytes, nested for readability. */
type Bytes = number | readonly Bytes[];

const header = [28, 0, ...Array.from({ length: 26 }, () => 0)];
const end = 0;
/** Slot that shows nothing. */
const none = 0x11, none5 = [1, 1];

/** @param bytes - Nested bytes. @returns Flat list. */
function flat(bytes: Bytes): number[] { return typeof bytes === "number" ? [bytes] : bytes.flatMap(flat); }
/** @param text - Characters. @param face - Named style. @returns Equation Editor characters. */
function chars(text: string, face = 3): Bytes { return [...text].map(char => [2, face + 128, char.charCodeAt(0) & 255, char.charCodeAt(0) >> 8]); }
/** @param items - Content. @returns Equation Editor line. */
function line(...items: Bytes[]): Bytes { return [1, items, end]; }
/** @param selector - Structure. @param variation - Variant. @param items - Slots and characters. @returns Equation Editor structure. */
function template(selector: number, variation: number, ...items: Bytes[]): Bytes { return [3, selector, variation, 0, items, end]; }
/** @param text - Characters. @param face - Named style. @returns MathType characters. */
function chars5(text: string, face = 3): Bytes { return [...text].map(char => [2, 0, face + 128, char.charCodeAt(0) & 255, char.charCodeAt(0) >> 8]); }
/** @param items - Content. @returns MathType line. */
function line5(...items: Bytes[]): Bytes { return [1, 0, items, end]; }
/** @param selector - Structure. @param variation - Variant. @param items - Slots and characters. @returns MathType structure. */
function template5(selector: number, variation: number, ...items: Bytes[]): Bytes { return [3, 0, selector, variation, 0, items, end]; }

/** @param bytes - Records of one Equation Editor equation. @returns Formula XML, or the problems. */
function convert(...bytes: Bytes[]): unknown { return read([3, 1, 1, 3, 10, 10, bytes, end]); }
/** @param bytes - Records of one MathType equation. @returns Formula XML, or the problems. */
function convert5(...bytes: Bytes[]): unknown { return read([5, 1, 0, 6, 0, [..."DSMT6"].map(char => char.charCodeAt(0)), 0, 0, bytes, end]); }
/** @param bytes - Equation data. @returns Formula XML, or the problems. */
function read(bytes: Bytes): unknown {
  const result = convertLegacyEquation(new Uint8Array([...header, ...flat(bytes)]));
  return result.ok ? content(result.element).replaceAll(/<(m:\w+Pr)>(?:<\/\1>)/gu, "") : result.problems;
}
/** @param text - Run text. @param style - Math style. @returns Run XML. */
function r(text: string, style?: string): string { return `<m:r>${style === undefined ? "" : `<m:rPr><m:sty m:val="${style}"/></m:rPr>`}<m:t>${text}</m:t></m:r>`; }

describe("Equation Editor 3 records", () => {
  it("joins runs and keeps styles", () => {
    expect(convert(line(chars("x"), chars("-", 6), chars("12", 8), chars("B", 7), chars("Δ", 5)))).toBe(`${r("x−12")}${r("B", "b")}${r("Δ", "p")}`);
    // A font record states bold in bit 0 and slant in bit 1.
    expect(convert([8, 3, 1, 65, 0], line([2, 125, 82, 0]))).toBe(r("R", "b"));
  });
  it("writes words as text and leaves only the last one to a script", () => {
    expect(convert(line(chars("if cm", 1), template(15, 0, none, line(chars("2", 8)))))).toBe(
      `<m:r><m:rPr><m:nor/></m:rPr><m:t xml:space="preserve">if </m:t></m:r><m:sSup><m:e><m:r><m:rPr><m:nor/></m:rPr><m:t>cm</m:t></m:r></m:e><m:sup>${r("2")}</m:sup></m:sSup>`);
  });
  it("reads marks closed by two end records and by one", () => {
    const marked = [0x22, 131, 120, 0, 6, 2, 0];
    const dotted = `<m:acc><m:accPr><m:chr m:val="\u0307"/></m:accPr><m:e>${r("x")}</m:e></m:acc>${r("y")}`;
    expect(convert(line([...marked, 0], chars("y")))).toBe(dotted);
    expect(convert(line(marked, chars("y")))).toBe(dotted);
  });
  it("shares the base of a prime with the subscript after it", () => {
    expect(convert(line([0x22, 131, 65, 0, 6, 5, 0, 0], template(15, 1, line(chars("1", 8)), none)))).toBe(
      `<m:sSubSup><m:e>${r("A")}</m:e><m:sub>${r("1")}</m:sub><m:sup>${r("′")}</m:sup></m:sSubSup>`);
  });
  it("takes a whole number as the base and drops empty scripts", () => {
    expect(convert(line(chars("10", 8), template(15, 2, line(), line(chars("3", 8)))))).toBe(`<m:sSup><m:e>${r("10")}</m:e><m:sup>${r("3")}</m:sup></m:sSup>`);
  });
  it("puts scripts before the base that follows them", () => {
    expect(convert(line(template(44, 2, line(chars("6", 8)), line(chars("14", 8))), chars("C")))).toBe(
      `<m:sPre><m:sub>${r("6")}</m:sub><m:sup>${r("14")}</m:sup><m:e>${r("C")}</m:e></m:sPre>`);
    expect(convert(line(chars("D"), template(44, 1, line(chars("1", 8)), none), chars(",", 2)))).toBe(`<m:sSub><m:e>${r("D")}</m:e><m:sub>${r("1")}</m:sub></m:sSub>${r(",")}`);
  });
  it("gives functions their argument and keeps a name without one as text", () => {
    expect(convert(line(chars("sin", 2), chars("θ", 4), chars("+", 6), chars("x")))).toBe(
      `<m:func><m:fName>${r("sin", "p")}</m:fName><m:e>${r("θ")}</m:e></m:func>${r("+x")}`);
    expect(convert(line(chars("max", 2)))).toBe(r("max", "p"));
    expect(convert(line(template(39, 1, line(chars("max", 2)), line(chars("a")), none), chars("Q")))).toBe(
      `<m:func><m:fName><m:limLow><m:e>${r("max", "p")}</m:e><m:lim>${r("a")}</m:lim></m:limLow></m:fName><m:e>${r("Q")}</m:e></m:func>`);
  });
  it("reads the lower limit before the upper one and finds an operand typed after the operator", () => {
    const sum = (operand: string) => `<m:nary><m:naryPr><m:chr m:val="∑"/><m:limLoc m:val="undOvr"/></m:naryPr><m:sub>${r("1")}</m:sub><m:sup>${r("n")}</m:sup><m:e>${r(operand)}</m:e></m:nary>`;
    const limits = [line(chars("1", 8)), line(chars("n"))];
    expect(convert(line(template(29, 1, line(chars("x")), limits, chars("∑", 6))))).toBe(sum("x"));
    expect(convert(line(template(29, 1, none, limits, chars("∑", 6)), chars("x"), chars("+", 6), chars("y")))).toBe(`${sum("x")}${r("+y")}`);
    // Without an operand the text after the operator stays, a space included.
    expect(convert(line(template(29, 1, none, limits, chars("∑", 6)), chars("\u2003", 24)))).toMatch(/<\/m:nary><m:r>.*\u2003/u);
    // A capital sigma typed into the free operator slot is a summation; other content carries limits or scripts.
    expect(convert(line(template(43, 2, none, limits, line(chars("Σ", 5))), chars("x")))).toBe(sum("x"));
    expect(convert(line(template(42, 0, none, none, line(chars("2", 8)), line(chars("x")))))).toBe(`<m:sSup><m:e>${r("x")}</m:e><m:sup>${r("2")}</m:sup></m:sSup>`);
  });
  it("aligns rows with alignment points and hides placeholders of an empty row", () => {
    const pile = (align: number) => convert([4, align, 0, line(chars("a"), chars("=", 6), chars("b")), line(), end]);
    const rows = (first: string) => `<m:eqArr><m:e>${first}</m:e><m:e>${r("\u200b")}</m:e></m:eqArr>`;
    expect(pile(1)).toBe(rows(r("&amp;") + r("a=b")));
    expect(pile(2)).toBe(rows(r("a=b")));
    expect(pile(3)).toBe(rows(r("a=b") + r("&amp;")));
    expect(pile(4)).toBe(rows(r("a") + r("&amp;") + r("=b")));
  });
  it("converts fences, matrices, fractions and roots", () => {
    expect(convert(line(template(2, 1, line([5, 1, 1, 1, 1, 2, 0, 0, line(chars("a")), line(chars("b")), end]), chars("{", 22))))).toBe(
      `<m:d><m:dPr><m:begChr m:val="{"/><m:endChr m:val=""/></m:dPr><m:e><m:m><m:mPr><m:plcHide m:val="1"/><m:mcs><m:mc><m:mcPr><m:count m:val="2"/><m:mcJc m:val="center"/></m:mcPr></m:mc></m:mcs></m:mPr>`
      + `<m:mr><m:e>${r("a")}</m:e><m:e>${r("b")}</m:e></m:mr></m:m></m:e></m:d>`);
    expect(convert(line(template(13, 1, line(chars("x")), line(chars("3", 8)))))).toBe(`<m:rad><m:deg>${r("3")}</m:deg><m:e>${r("x")}</m:e></m:rad>`);
    expect(convert(line(template(41, 1, line(chars("a")), line(chars("b")))))).toBe(`<m:f><m:fPr><m:type m:val="lin"/></m:fPr><m:num>${r("a")}</m:num><m:den>${r("b")}</m:den></m:f>`);
  });
});

describe("MathType 4 and later records", () => {
  it("reads definitions, preferences and author fonts", () => {
    const text = (value: string): number[] => [...value].map(char => char.charCodeAt(0)).concat(0);
    // Variables are upright in these preferences; the second font is bold and slanted.
    const preferences = [18, 0, 1, 0x21, 0x2f, 1, 0x4a, 0x5f, 3, 1, 0, 0, 1, 0];
    expect(convert5([19, text("Win")], [17, 5, text("Times")], [17, 5, text("Arial")], [8, 1, 0], [8, 2, 3], preferences, [16, 0, 0, 0, 0, 0, 0, 0], [15, 1], [120, 2, 9, 9],
      line5(chars5("x"), [2, 4, 126, 82, 0, 7]))).toBe(`${r("x", "p")}${r("R", "bi")}`);
  });
  it("uses the later structure numbers", () => {
    const x = line5(chars5("x")), two = line5(chars5("2", 8));
    expect(convert5(line5(chars5("x"), template5(28, 0, none5, two)))).toBe(`<m:sSup><m:e>${r("x")}</m:e><m:sup>${r("2")}</m:sup></m:sSup>`);
    expect(convert5(line5(template5(1, 1, x, chars5("(", 22))))).toBe(`<m:d><m:dPr><m:endChr m:val=""/></m:dPr><m:e>${r("x")}</m:e></m:d>`);
    expect(convert5(line5(template5(9, 0x22, x)))).toBe(`<m:d><m:dPr><m:begChr m:val="["/><m:endChr m:val="["/></m:dPr><m:e>${r("x")}</m:e></m:d>`);
    expect(convert5(line5(template5(15, 0x36, x, two, none5)))).toBe(
      `<m:nary><m:naryPr><m:chr m:val="∯"/><m:limLoc m:val="subSup"/><m:supHide m:val="1"/></m:naryPr><m:sub>${r("2")}</m:sub><m:sup/><m:e>${r("x")}</m:e></m:nary>`);
    expect(convert5(line5(template5(31, 2, line5(chars5("AB")))))).toBe(
      `<m:groupChr><m:groupChrPr><m:chr m:val="→"/><m:pos m:val="top"/><m:vertJc m:val="bot"/></m:groupChrPr><m:e>${r("AB")}</m:e></m:groupChr>`);
    expect(convert5(line5(template5(36, 2, x)))).toBe(
      `<m:borderBox><m:borderBoxPr><m:hideTop m:val="1"/><m:hideBot m:val="1"/><m:hideLeft m:val="1"/><m:hideRight m:val="1"/><m:strikeBLTR m:val="1"/></m:borderBoxPr><m:e>${r("x")}</m:e></m:borderBox>`);
    expect(convert5(line5(template5(14, 0x24, two, none5)))).toBe(
      `<m:groupChr><m:groupChrPr><m:chr m:val="→"/><m:vertJc m:val="bot"/></m:groupChrPr><m:e>${r("2")}</m:e></m:groupChr>`);
  });
});

describe("equations that stay as they are", () => {
  it("names every unsupported part instead of leaving it out", () => {
    expect(convert(line(chars("x"), template(40, 1, line(chars("a")), none), [2, 134, 0x12, 0xe9]))).toEqual([{ code: "long-division" }, { code: "character", detail: "U+E912" }]);
    expect(convert(line([5, 1, 1, 1, 1, 1, 0, 1, line(chars("a")), end]))).toEqual([{ code: "matrix-lines", detail: undefined }]);
    expect(convert(line(template(60, 0, line())))).toEqual([{ code: "structure", detail: "60" }]);
  });
  it("reports empty, unknown and cut-off data", () => {
    expect(convert(line())).toEqual([{ code: "empty" }]);
    expect(read([2, 1, 0, 3, 0])).toEqual([{ code: "version", detail: "2" }]);
    expect(read([3, 1, 1, 3, 10, 1, 2, 131])).toMatchObject([{ code: "damaged" }]);
    expect(convertLegacyEquation(new Uint8Array())).toMatchObject({ ok: false, problems: [{ code: "damaged" }] });
  });
  it("always ends on arbitrary data", () => {
    let seed = 7;
    const random = (): number => (seed = seed * 48271 % 2147483647) % 256;
    for (let round = 0; round < 2000; round++) {
      const bytes = new Uint8Array([...header, round % 2 === 0 ? 3 : 5, 1, 0, 3, 0, 0, 0, ...Array.from({ length: random() }, random)]);
      const result = convertLegacyEquation(bytes);
      if (result.ok) expect(Object.keys(result.element satisfies OmmlElement)).toEqual(["m:oMath"]);
    }
  });
});
