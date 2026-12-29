import { readdirSync } from "node:fs";
import { getMathVisualSlots, insertMathVisualText, mathTemplates, parseMathLatex } from "@quirekit/math";
import { describe, expect, it } from "vitest";
import { latexToOmml } from "../latex";
import { content, formula, sampleFormulas } from "../test-support/word";
import type { OmmlElement } from "../types";
import { decodeOmml, updateOmml } from "../update";

const red = '<w:rPr><w:color w:val="FF0000"/></w:rPr>';

/**
 * Reads a formula that must be editable.
 * @param element - Word formula.
 * @returns LaTeX.
 */
function read(element: OmmlElement): string {
  const result = decodeOmml(element);
  if (!result.ok) throw new Error(result.diagnostic.message);
  return result.latex;
}

/**
 * Applies an edit and checks that the merged formula reads like the edit alone.
 * @param base - Original formula.
 * @param latex - Edited source.
 * @returns Merge result.
 */
function edit(base: OmmlElement, latex: string) {
  const display = "m:oMathPara" in base;
  const result = updateOmml(base, latex, { display }), plain = latexToOmml(latex, { display });
  if (!result.ok || !plain.ok) throw new Error(latex);
  if (!latex.includes("qkobject")) expect(read(result.element), latex).toBe(read(plain.element));
  return result;
}

/**
 * Edits formula content and returns the merged content.
 * @param xml - Original content.
 * @param latex - Edited source.
 * @returns Merged content.
 */
function merged(xml: string, latex: string): string {
  return content(edit(formula(xml), latex).element);
}

/**
 * Lists typical edits of a source: typing at both ends, in the middle and in every slot, deleting, and wrapping.
 * @param latex - Original source.
 * @returns Edited sources.
 */
function edits(latex: string): string[] {
  const parsed = parseMathLatex(latex);
  if (!parsed.ok) throw new Error(latex);
  const middle = parsed.document.root.children[parsed.document.root.children.length >> 1]?.source;
  return [
    `${latex}+z`, `z${latex}`, `\\frac{${latex}}{2}`,
    ...middle === undefined ? [] : [`${latex.slice(0, middle.start)} z ${latex.slice(middle.start)}`, `${latex.slice(0, middle.start)} ${latex.slice(middle.end)}`],
    ...getMathVisualSlots(parsed.document).flatMap(slot =>
      insertMathVisualText(parsed.document, { focus: { slot: slot.id, index: slot.sequence.children.length } }, "q")?.latex ?? [])
  ].filter(item => parseMathLatex(item).ok);
}

describe("editing a Word formula", () => {
  const files = readdirSync(new URL("../../../math/test-support/word/automation/", import.meta.url)).filter(name => /^w\d-.*\.xml$/u.test(name) && !name.includes("mathPr"));

  it.each(files)("opens every formula of %s and applies edits everywhere", (file) => {
    for (const base of sampleFormulas(file)) {
      const latex = read(base), display = "m:oMathPara" in base;
      const same = updateOmml(base, latex, { display });
      expect(same.ok && same.element, latex).toBe(base);
      const plain = latexToOmml(latex, { display });
      expect(plain.ok && read(plain.element), latex).toBe(latex);
      for (const next of edits(latex)) edit(base, next);
    }
  });

  it("edits every formula QuireKit writes without adding details", () => {
    for (const template of mathTemplates) {
      const encoded = latexToOmml(template.preview ?? template.pattern.replace("◊", ""));
      if (!encoded.ok) throw new Error(template.id);
      for (const next of edits(read(encoded.element))) expect(edit(encoded.element, next).detailed, `${template.id}: ${next}`).toBe(false);
    }
  });
});

describe("details kept while editing", () => {
  it("keeps the formatting of untouched characters and continues it in new ones", () => {
    const base = `<m:r>${red}<m:t>a+b</m:t></m:r><m:r><m:t>=c</m:t></m:r>`;
    expect(merged(base, "a+b=cd")).toBe(`<m:r>${red}<m:t>a+b</m:t></m:r><m:r><m:t>=c</m:t></m:r><m:r><m:t>d</m:t></m:r>`);
    expect(merged(base, "a+xb=c")).toContain('<w:color w:val="FF0000"/></w:rPr><m:t>x</m:t>');
    expect(merged(base, "a+x=c")).toContain('<w:color w:val="FF0000"/></w:rPr><m:t>x</m:t>');
    expect(edit(formula(base), "a+xb=c").detailed).toBe(true);
  });

  it("does not carry bold onto characters of another style, or a text font onto formula characters", () => {
    const bold = '<m:r><m:rPr><m:sty m:val="b"/></m:rPr><w:rPr><w:b/><w:sz w:val="32"/></w:rPr><m:t>A</m:t></m:r>';
    expect(merged(bold, "\\mathbf{A}x")).toMatch(/<w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"\/><w:sz w:val="32"\/><\/w:rPr><m:t>x/u);
    const text = '<m:r><m:rPr><m:nor/></m:rPr><w:rPr><w:rFonts w:eastAsia="宋体"/><w:sz w:val="32"/></w:rPr><m:t>当</m:t></m:r>';
    expect(merged(text, "\\text{当}x")).toMatch(/<w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"\/><w:sz w:val="32"\/><\/w:rPr><m:t>x/u);
    expect(merged(text, "\\text{当且}")).toContain('<w:rPr><w:rFonts w:eastAsia="宋体"/><w:sz w:val="32"/></w:rPr><m:t>且');
  });

  it("keeps the settings of a structure whose content changes", () => {
    const bracket = `<m:d><m:dPr><m:sepChr m:val=""/><m:grow m:val="0"/><m:ctrlPr>${red}</m:ctrlPr></m:dPr><m:e><m:r><m:t>x</m:t></m:r></m:e></m:d>`;
    expect(merged(bracket, "\\left(x+1\\right)")).toBe(bracket.replace("</m:r></m:e>", "</m:r><m:r><m:t>+1</m:t></m:r></m:e>"));
    // Changing the bracket itself keeps the size setting and the color.
    expect(merged(bracket, "\\left[x\\right]")).toBe(`<m:d><m:dPr><m:begChr m:val="["/><m:endChr m:val="]"/><m:grow m:val="0"/><m:ctrlPr>${red}</m:ctrlPr></m:dPr><m:e><m:r><m:t>x</m:t></m:r></m:e></m:d>`);
  });

  it("keeps details when content is wrapped in a new structure or taken out of one", () => {
    const base = `<m:r>${red}<m:t>a</m:t></m:r><m:nary><m:naryPr><m:chr m:val="∑"/><m:grow/><m:subHide/><m:supHide/></m:naryPr><m:sub/><m:sup/><m:e><m:r><m:t>b</m:t></m:r></m:e></m:nary>`;
    const wrapped = edit(formula(base), "\\frac{a\\sum{b}}{2}");
    expect(content(wrapped.element)).toContain(`<m:num>${base}</m:num>`);
    expect(content(edit(wrapped.element, "a\\sum{b}").element)).toBe(base);
  });

  it("adds a script to a base without losing the other script", () => {
    const base = `<m:sSub><m:sSubPr><m:ctrlPr>${red}</m:ctrlPr></m:sSubPr><m:e><m:r>${red}<m:t>x</m:t></m:r></m:e><m:sub><m:r>${red}<m:t>1</m:t></m:r></m:sub></m:sSub>`;
    expect(merged(base, "x_{1}^{2}")).toBe(`<m:sSubSup><m:sSubSupPr><m:ctrlPr>${red}</m:ctrlPr></m:sSubSupPr>${base.replace(/^.*?<\/m:sSubPr>|<\/m:sSub>$/gu, "")}<m:sup><m:r><w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/><w:color w:val="FF0000"/></w:rPr><m:t>2</m:t></m:r></m:sup></m:sSubSup>`);
  });

  it("keeps matrix settings and untouched rows when rows and columns change", () => {
    const cell = (text: string) => `<m:e><m:r>${red}<m:t>${text}</m:t></m:r></m:e>`;
    const settings = '<m:plcHide/><m:rSpRule m:val="3"/><m:rSp m:val="2"/>';
    const base = `<m:m><m:mPr>${settings}<m:mcs><m:mc><m:mcPr><m:count m:val="2"/><m:mcJc m:val="center"/></m:mcPr></m:mc></m:mcs></m:mPr><m:mr>${cell("a")}${cell("b")}</m:mr><m:mr>${cell("c")}${cell("d")}</m:mr></m:m>`;
    const row = merged(base, "\\begin{matrix}a&b\\\\x&y\\\\c&d\\end{matrix}");
    expect(row).toContain(settings);
    expect(row).toContain(`<m:mr>${cell("c")}${cell("d")}</m:mr></m:m>`);
    const column = merged(base, "\\begin{matrix}a&x&b\\\\c&y&d\\end{matrix}");
    expect(column).toContain(settings);
    expect(column).toContain('<m:count m:val="3"/>');
    expect(column).toContain(`${cell("a")}<m:e><m:r>`);
  });

  it("keeps bookmarks, deleted text and field codes beside their neighbours", () => {
    const start = '<w:bookmarkStart w:id="1" w:name="b"/>', end = '<w:bookmarkEnd w:id="1"/>';
    const deleted = '<w:del w:id="2" w:author="A"><m:r><m:t>old</m:t></m:r></w:del>';
    const base = `${start}<m:r><m:t>a</m:t></m:r>${deleted}${end}<m:r><m:t>+b</m:t></m:r>`;
    expect(merged(base, "a+bc")).toBe(`${base}<m:r><m:t>c</m:t></m:r>`);
    expect(merged(base, "x+b")).toBe(`${start}<m:r><m:t>x</m:t></m:r>${deleted}${end}<m:r><m:t>+b</m:t></m:r>`);
    expect(merged(base, "+b")).toBe(`${start}${deleted}${end}<m:r><m:t>+b</m:t></m:r>`);
    const field = '<m:r><w:fldChar w:fldCharType="begin"/></m:r><m:r><w:instrText>SEQ</w:instrText></m:r><m:r><w:fldChar w:fldCharType="separate"/></m:r>';
    const close = '<m:r><w:fldChar w:fldCharType="end"/></m:r>';
    expect(merged(`${field}<m:r><m:t>1</m:t></m:r>${close}<m:r><m:t>.</m:t></m:r>`, "2.")).toBe(`${field}<m:r><m:t>2</m:t></m:r>${close}<m:r><m:t>.</m:t></m:r>`);
  });

  it("closes a range whose start was deleted with its structure", () => {
    const base = '<m:f><m:num><w:bookmarkStart w:id="7" w:name="b"/><m:r><m:t>a</m:t></m:r></m:num><m:den><m:r><m:t>b</m:t></m:r></m:den></m:f><m:r><m:t>x</m:t></m:r><w:bookmarkEnd w:id="7"/>';
    expect(merged(base, "x")).toBe('<w:bookmarkStart w:id="7" w:name="b"/><m:r><m:t>x</m:t></m:r><w:bookmarkEnd w:id="7"/>');
  });

  it("types inside an inserted revision or a link, and removes a link whose text is gone", () => {
    const inside = '<m:r><w:ins w:id="0" w:author="A"><w:rPr><w:b/></w:rPr><m:t>zy</m:t></w:ins></m:r>';
    expect(merged(`${inside}<m:r><m:t>+1</m:t></m:r>`, "zy+12")).toBe(`${inside}<m:r><m:t>+1</m:t></m:r><m:r><m:t>2</m:t></m:r>`);
    const link = (xml: string) => `<w:hyperlink w:anchor="a">${xml}</w:hyperlink>`;
    expect(merged(link("<m:r><m:t>ab</m:t></m:r>"), "axb")).toBe(link("<m:r><m:t>a</m:t></m:r><m:r><m:t>x</m:t></m:r><m:r><m:t>b</m:t></m:r>"));
    expect(merged(`${link("<m:r><m:t>ab</m:t></m:r>")}<m:r><m:t>c</m:t></m:r>`, "c")).toBe("<m:r><m:t>c</m:t></m:r>");
  });

  it("keeps the brackets of an equation number when the number changes", () => {
    const number = (text: string) => `<m:r><m:t>#</m:t></m:r><m:d><m:dPr><m:begChr m:val="（"/><m:endChr m:val="）"/></m:dPr><m:e><m:r>${red}<m:t>${text}</m:t></m:r></m:e></m:d>`;
    const base = (text: string) => `<m:eqArr><m:eqArrPr><m:maxDist m:val="1"/><m:objDist m:val="1"/></m:eqArrPr><m:e><m:r><m:t>x</m:t></m:r>${number(text)}</m:e></m:eqArr>`;
    expect(read(formula(base("1")))).toBe("x\\tag{1}");
    expect(merged(base("1"), "x\\tag{2}").replaceAll('<w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/>', "")).toBe(base("2"));
    expect(merged(base("1"), "x")).toBe("<m:r><m:t>x</m:t></m:r>");
  });

  it("moves, keeps and deletes content that cannot be edited", () => {
    const picture = '<w:drawing><wp:inline distT="0"><a:x/></wp:inline></w:drawing>';
    const base = formula(`<m:r><m:t>a</m:t></m:r><m:r>${picture}</m:r><m:r><m:t>b</m:t></m:r>`);
    const object = /\\qkobject\{\w+\}/u.exec(read(base))![0];
    expect(read(base)).toBe(`a${object}b`);
    expect(content(edit(base, `ab${object}`).element)).toBe(`<m:r><m:t>a</m:t></m:r><m:r><m:t>b</m:t></m:r><m:r>${picture}</m:r>`);
    expect(content(edit(base, `\\frac{a}{${object}}b`).element)).toContain(`<m:den><m:r>${picture}</m:r></m:den>`);
    expect(content(edit(base, "ab").element)).toBe("<m:r><m:t>a</m:t></m:r><m:r><m:t>b</m:t></m:r>");
    const lost = edit(base, "a\\qkobject{00000000}");
    expect(lost.losses).toEqual(["object"]);
    expect(content(lost.element)).toBe("<m:r><m:t>a</m:t></m:r>");
    expect(latexToOmml(`a${object}`)).toMatchObject({ losses: ["object"] });
  });

  it("edits several formulas of one paragraph as rows", () => {
    const line = (text: string, last = false) => `<m:oMath><m:r><m:t>${text}</m:t></m:r>${last ? "" : "<m:r><w:br/></m:r>"}</m:oMath>`;
    const properties = '<m:oMathParaPr><m:jc m:val="left"/></m:oMathParaPr>';
    const base = `<m:oMathPara>${properties}${line("a=1")}${line("b=2", true)}</m:oMathPara>`;
    expect(read(formula(base))).toBe("\\begin{array}{l}a=1 \\\\ b=2\\end{array}");
    expect(merged(base, "\\begin{array}{l}a=1\\\\c=3\\\\b=2\\end{array}")).toBe(`<m:oMathPara>${properties}${line("a=1")}${line("c=3")}${line("b=2", true)}</m:oMathPara>`);
    expect(merged(base, "\\begin{array}{r}a=1\\\\b=2\\end{array}")).toContain('<m:jc m:val="right"/>');
    // Leaving the row form joins the formulas into one.
    expect(merged(base, "a=1b=2")).toContain('<m:oMath><m:r><m:t>a=1</m:t></m:r>');
  });

  it("changes between display and inline without touching the content", () => {
    const base = formula(`<m:r>${red}<m:t>x</m:t></m:r>`);
    const display = updateOmml(base, "x", { display: true });
    expect(display.ok && content(display.element)).toBe(`<m:oMathPara><m:oMath><m:r>${red}<m:t>x</m:t></m:r></m:oMath></m:oMathPara>`);
    const inline = display.ok ? updateOmml(display.element, "x") : display;
    expect(inline.ok && content(inline.element)).toBe(`<m:r>${red}<m:t>x</m:t></m:r>`);
  });

  it("reports broken LaTeX instead of changing the formula", () => {
    expect(updateOmml(formula("<m:r><m:t>x</m:t></m:r>"), "\\frac{x")).toMatchObject({ ok: false });
  });
});
