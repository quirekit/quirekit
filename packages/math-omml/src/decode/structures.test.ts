import { describe, expect, it } from "vitest";
import { latexToOmml } from "../latex";
import { ommlToLatex } from "../omml-to-latex";
import { formula } from "../test-support/word";
import { decodeOmml } from "../update";

/**
 * Reads formula content.
 * @param xml - Children of `m:oMath`.
 * @returns LaTeX.
 */
function read(xml: string): string {
  const result = decodeOmml(formula(xml));
  if (!result.ok) throw new Error(result.diagnostic.message);
  return result.latex;
}

const run = (text: string, properties = "") => `<m:r>${properties}<m:t>${text}</m:t></m:r>`;
const slot = (tag: string, text: string) => `<${tag}>${run(text)}</${tag}>`;
const value = (tag: string, text: string) => `<${tag} m:val="${text}"/>`;

describe("Word structures in LaTeX", () => {
  it.each([
    "\\sfrac{a}{b}", "\\flatfrac{a}{b}", "\\prescript{14}{6}{C}", "\\cancel{x}", "\\bcancel{x}", "\\xcancel{x}", "\\enclose{top left horizontalstrike}{x}",
    "\\smash{x}", "\\smash[t]{x}", "\\smash[b]{x}", "\\mathrlap{x}", "\\overbracket{x}", "\\underbracket{x}_{n}", "\\overparen{x}", "\\underparen{x}",
    "\\xrightarrow[a]{b}", "\\xLeftrightarrow{b}", "\\xrightleftharpoons[a]{b}", "\\xmapsto{b}", "\\ddddot{x}", "\\fint_{a}^{b}{x}", "\\ointctrclockwise{x}",
    "\\bigsqcap_{a}^{b}{x}", "\\mathop{⨊}_{a}^{b}{x}", "\\mathop{⨊}\\nolimits_{a}{x}", "\\mathop{\\hat{T}}_{a}{x}", "\\operatorname*{argmax}_{x}{f}",
    "\\operatorname{abc}_{x}^{2}{f}", "\\left⦅x\\right⦆", "\\left\\llbracket x\\right\\rrbracket ", "\\mathbfcal{A}", "\\mathbffrak{A}", "\\mathsfit{A}",
    "\\mathbfsf{A}", "\\mathbfsfit{A}", "\\begin{array}[t]{lr}a & b\\end{array}", "\\begin{aligned}[b]a&=b\\end{aligned}",
    "\\begin{alignedat}{2}a&=b&c&=d\\end{alignedat}", "x=1\\tag{1}", "x=1\\tag*{A-1}", "\\begin{aligned}a&=b\\tag{1} \\\\ c&=d\\tag{2}\\end{aligned}",
    "\\begin{cases}a & b \\\\ c & d\\end{cases}", "\\begin{matrix}a \\\\ {}\\end{matrix}", "\\begin{matrix}a \\\\ {}[2pt]\\end{matrix}", "\\sqrt[{a]}]{x}", "a\\enspace b", "\\textasciicircum "
  ])("writes and reads %s exactly", (latex) => {
    const encoded = latexToOmml(latex);
    if (!encoded.ok) throw new Error(encoded.diagnostic.message);
    expect(encoded.losses).toEqual([]);
    expect(ommlToLatex(encoded.element)).toEqual({ ok: true, latex });
  });

  it("reads group characters by where they sit", () => {
    const group = (chr: string, pos: string, vertJc: string, text = "ab") =>
      `<m:groupChr><m:groupChrPr>${value("m:chr", chr)}${value("m:pos", pos)}${value("m:vertJc", vertJc)}</m:groupChrPr>${slot("m:e", text)}</m:groupChr>`;
    expect(read(group("→", "top", "bot"))).toBe("\\overrightarrow{ab}");
    expect(read(group("→", "top", "bot", "a"))).toBe("\\vec{a}");
    expect(read(group("→", "top", "top"))).toBe("\\xrightarrow[ab]{}");
    expect(read(group("→", "bot", "bot"))).toBe("\\xrightarrow{ab}");
    expect(read(group("⇒", "top", "bot"))).toBe("\\overset{\\Rightarrow }{ab}");
    expect(read(`<m:limUpp>${slot("m:e", "x").replace(run("x"), group("→", "top", "top"))}${slot("m:lim", "n")}</m:limUpp>`)).toBe("\\xrightarrow[ab]{n}");
  });

  it("reads accent characters written by other producers", () => {
    const accent = (chr: string) => read(`<m:acc><m:accPr>${value("m:chr", chr)}</m:accPr>${slot("m:e", "x")}</m:acc>`);
    expect(["˙", "‾", "~", "\u20E9", "\u0333"].map(accent)).toEqual(["\\dot{x}", "\\bar{x}", "\\widetilde{x}", "\\overbracket{x}", "\\overset{\u0333}{x}"]);
  });

  it("looks through grouping boxes, visible phantoms, links and inserted revisions", () => {
    const x = run("x");
    for (const xml of [`<m:box><m:boxPr><m:opEmu/></m:boxPr><m:e>${x}</m:e></m:box>`, `<m:phant><m:phantPr><m:transp/></m:phantPr><m:e>${x}</m:e></m:phant>`,
      `<w:hyperlink>${x}</w:hyperlink>`, `<w:ins>${x}</w:ins>`, `<w:sdt><w:sdtPr/><w:sdtContent>${x}</w:sdtContent></w:sdt>`]) expect(read(`${xml}${run("y")}`)).toBe("xy");
  });

  it("joins characters of one font across runs and marks", () => {
    const upright = '<m:rPr><m:sty m:val="p"/></m:rPr>';
    expect(read(`${run("si", upright)}<w:proofErr w:type="spellEnd"/>${run("n", upright)}${run("x")}`)).toBe("\\mathrm{sin}x");
  });

  it("maps every space and unknown character to something LaTeX reads", () => {
    expect(read(run("a\u00A0b\u2005c\u3000d\u200Be\uFE00f\uE000"))).toBe("a\\ b\\;c\\quad def\uE000");
    expect(read(run("a b\\^~", "<m:rPr><m:nor/></m:rPr>"))).toBe("\\text{a b\\textbackslash{}\\textasciicircum{}\\textasciitilde{}}");
  });

  it("reads a group whose character is empty as a plain label", () => {
    expect(read(`<m:groupChr><m:groupChrPr>${value("m:chr", "")}</m:groupChrPr>${slot("m:e", "ab")}</m:groupChr>`)).toBe("\\underset{}{ab}");
  });

  it("reads piecewise functions by the alignment of their columns", () => {
    const piecewise = (columns: string) => `<m:d><m:dPr>${value("m:begChr", "{")}${value("m:endChr", "")}</m:dPr><m:e><m:m><m:mPr><m:mcs><m:mc><m:mcPr>${value("m:count", "2")}${columns}</m:mcPr></m:mc></m:mcs></m:mPr>`
      + `<m:mr>${slot("m:e", "a")}${slot("m:e", "b")}</m:mr></m:m></m:e></m:d>`;
    expect(read(piecewise(value("m:mcJc", "left")))).toBe("\\begin{cases}a & b\\end{cases}");
    expect(read(piecewise(value("m:mcJc", "center")))).toBe("\\left\\{\\begin{matrix}a & b\\end{matrix}\\right.");
    expect(read(piecewise(""))).toBe("\\left\\{\\begin{matrix}a & b\\end{matrix}\\right.");
  });

  it("pads uneven matrix rows and keeps literal alignment characters", () => {
    expect(read("<m:m><m:mr><m:e/><m:e/></m:mr><m:mr><m:e/></m:mr></m:m>")).toBe("\\begin{matrix} &  \\\\  & \\end{matrix}");
    expect(ommlToLatex(formula(`<m:eqArr>${slot("m:e", "x").replace(run("x"), run("a&amp;b", "<m:rPr><m:nor/></m:rPr>"))}</m:eqArr>`)))
      .toEqual({ ok: true, latex: "\\begin{gathered}\\text{a\\&b}\\end{gathered}" });
  });
});
