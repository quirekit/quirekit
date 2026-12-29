import { readdirSync, readFileSync } from "node:fs";
import { createMathJaxRenderer } from "@quirekit/math-mathjax";
import { describe, expect, it } from "vitest";
import { ommlToMathML } from "./convert";
import { resolveOmmlFormat, type OmmlThemeColor } from "./resolve";
import { formula as read, sampleFormulas } from "../test-support/word";
import { ommlAppearance } from "./appearance";

const samples = new URL("../../../math/test-support/word/automation/", import.meta.url);

describe("OMML display conversion", () => {
  it("draws every Word sample formula, including those that cannot be edited", async () => {
    const renderer = createMathJaxRenderer({ maxEntries: 256 });
    const formulas = readdirSync(samples).filter(name => /^w[12]-.*\.xml$/u.test(name) && !name.includes("mathPr"))
      .flatMap(file => sampleFormulas(file).map(formula => ({ file, formula })));
    expect(formulas).toHaveLength(102);
    for (const { file, formula } of formulas) {
      const converted = ommlToMathML(formula);
      expect(converted.approximations, file).toEqual([]);
      const layout = await renderer.renderMarkup(converted.mathml, "公式");
      expect(layout.width, `${file}: ${converted.mathml}`).toBeGreaterThan(0);
    }
    renderer.dispose();
  }, 120000);

  it("shows a formula with tracked changes inside as its final text", () => {
    const xml = readFileSync(new URL("w3-revisions.xml", samples), "utf8");
    const partial = read(xml.match(/<case kind="partial-edit">.*?<m:oMath>(.*?)<\/m:oMath>/su)![1]!);
    expect(ommlToMathML(partial).mathml).toBe('<math xmlns="http://www.w3.org/1998/Math/MathML" display="inline"><mrow><mi>a</mi><mi>z</mi><mi>b</mi></mrow></math>');
  });

  /** @param xml - Formula content. @returns Markup inside `<math>`. */
  const draw = (xml: string): string => ommlToMathML(read(xml)).mathml.replace(/^<math[^>]*>|<\/math>$/gu, "");
  const run = (text: string, properties = "") => `<m:r><w:rPr>${properties}</w:rPr><m:t>${text}</m:t></m:r>`;
  const color = (value: string) => `<w:color w:val="${value}"/>`;

  it("draws unknown structures as a box and reports them", () => {
    const converted = ommlToMathML(read("<m:unknown/><m:r><m:t>x&lt;1</m:t></m:r>"));
    expect(converted.approximations).toEqual(["object"]);
    expect(converted.mathml).toContain('<menclose notation="box">');
    expect(converted.mathml).toContain("<mi>x</mi><mo>&lt;</mo><mn>1</mn>");
  });

  it("draws the color, shading, lines and local size of characters", () => {
    expect(draw(`${run("a", color("FF0000"))}${run("b", color("auto"))}${run("c", color("000000"))}`)).toBe('<mrow><mstyle mathcolor="#FF0000"><mrow><mi>a</mi></mrow></mstyle><mi>b</mi><mstyle mathcolor="#000000"><mrow><mi>c</mi></mrow></mstyle></mrow>');
    expect(draw(`${run("a+b", color("000000"))}${run("c")}`)).toBe('<mstyle mathcolor="#000000"><mrow><mi>a</mi><mo>+</mo><mi>b</mi><mstyle mathcolor="currentColor"><mrow><mi>c</mi></mrow></mstyle></mrow></mstyle>');
    expect(draw(run("ab", '<w:strike/>'))).toContain('<menclose notation="horizontalstrike"><mrow><mi>a</mi><mi>b</mi></mrow></menclose>');
    expect(draw(`${run("abc", '<w:sz w:val="24"/>')}${run("d", '<w:sz w:val="36"/>')}`)).toContain('<mi>c</mi><mstyle mathsize="150%"><mrow><mi>d</mi></mrow></mstyle>');
  });

  it("paints a background without gaps, over the structures it covers completely", () => {
    const yellow = '<w:highlight w:val="yellow"/>', strut = '<mspace width="0em" height="0.95em" depth="0.22em"></mspace>';
    const fraction = (control: string) => `<m:f><m:fPr><m:ctrlPr><w:rPr>${control}</w:rPr></m:ctrlPr></m:fPr><m:num>${run("x", yellow)}</m:num><m:den>${run("y", yellow)}</m:den></m:f>`;
    const drawn = "<mfrac><mrow><mi>x</mi></mrow><mrow><mi>y</mi></mrow></mfrac>";
    expect(draw(`${run("a+", yellow)}<w:bookmarkStart w:id="1" w:name="n"/>${fraction(yellow)}${run("b")}`))
      .toBe(`<mrow><mstyle mathbackground="#FFFF00">${strut}<mrow><mi>a</mi><mo>+</mo>${drawn}</mrow></mstyle><mi>b</mi></mrow>`);
    // A control character without the background leaves the space around the fraction bar unpainted.
    expect(draw(fraction(""))).toBe('<mrow><mfrac><mrow><mstyle mathbackground="#FFFF00"><mrow><mi>x</mi></mrow></mstyle></mrow><mrow><mstyle mathbackground="#FFFF00"><mrow><mi>y</mi></mrow></mstyle></mrow></mfrac></mrow>');
    expect(draw(run("a", '<w:shd w:val="pct15" w:color="auto" w:fill="FFFFFF"/>'))).toContain('mathbackground="#D9D9D9"');
  });

  it("underlines a formula only as a whole", () => {
    const underline = '<w:u w:val="single"/>';
    expect(draw(`${run("a", underline)}${run("b", underline)}`)).toBe('<menclose notation="bottom"><mrow><mi>a</mi><mi>b</mi></mrow></menclose>');
    expect(draw(`${run("a", underline)}${run("b")}`)).toBe("<mrow><mi>a</mi><mi>b</mi></mrow>");
  });

  it("draws the row and column spacing of matrices and equation arrays", () => {
    const value = (name: string, content: number) => `<m:${name} m:val="${content}"/>`;
    const matrix = (properties: string) => `<m:m><m:mPr>${properties}</m:mPr><m:mr><m:e>${run("a")}</m:e><m:e>${run("b")}</m:e></m:mr></m:m>`;
    const spacing = (properties: string) => /<mtable ([^>]*?) ?columnalign/u.exec(draw(matrix(properties)))![1];
    expect(ommlAppearance(read(matrix(""))).formatted).toBe(false);
    expect(ommlAppearance(read(matrix(value("rSpRule", 1)))).formatted).toBe(true);
    expect(spacing(value("rSpRule", 1) + value("cGpRule", 2))).toBe('data-row-pitch="1.758" columnspacing="2em"');
    expect(spacing(value("rSpRule", 4) + value("rSp", 3) + value("cGpRule", 4) + value("cGp", 3))).toBe('data-row-pitch="1.758" columnspacing="1.5em"');
    expect(spacing(value("rSpRule", 3) + value("rSp", 420) + value("cGpRule", 3) + value("cGp", 105) + value("cSp", 630))).toBe('data-row-pitch="2" columnspacing="0.5em" data-column-width="3"');
    expect(draw(`<m:eqArr><m:eqArrPr>${value("rSpRule", 2)}</m:eqArrPr><m:e>${run("a")}</m:e><m:e>${run("b")}</m:e></m:eqArr>`)).toContain('data-row-pitch="2.344"');
  });

  it("resolves theme colors and character styles, direct formatting first", () => {
    const formula = read(`${run("a", '<w:rStyle w:val="Note"/>')}${run("b", '<w:rStyle w:val="Note"/><w:color w:val="FF0000" w:themeColor="accent1" w:themeShade="BF"/>')}`);
    const resources = {
      themeColor: (reference: OmmlThemeColor) => reference.slot === "accent1" && reference.shade === "BF" ? "#2f5496" : undefined,
      characterStyle: (id: string) => id === "Note" ? { color: "#808080", background: "#ddeeff", fontSize: 16 } : undefined
    };
    const resolved = resolveOmmlFormat(formula, resources);
    expect(ommlAppearance(resolved)).toEqual({ fontSize: 16, formatted: true });
    expect(ommlToMathML(resolved).mathml).toContain('<mstyle mathbackground="#DDEEFF">');
    expect(ommlToMathML(resolved).mathml).toMatch(/mathcolor="#808080".*<mi>a<.*mathcolor="#2F5496".*<mi>b</u);
    const overridden = resolveOmmlFormat(formula, { ...resources, overridden: new Set(["w:color", "w:shd", "w:sz"]) });
    expect(ommlAppearance(overridden)).toEqual({ fontSize: undefined, formatted: false });
    const plain = read(run("a", color("FF0000")));
    expect(resolveOmmlFormat(plain, resources)).toBe(plain);
  });

  it("colors the strokes of a structure without coloring its content", () => {
    const fraction = `<m:f><m:fPr><m:ctrlPr><w:rPr>${color("FF0000")}</w:rPr></m:ctrlPr></m:fPr><m:num>${run("a")}</m:num><m:den>${run("b", color("FF0000"))}</m:den></m:f>`;
    expect(draw(fraction)).toBe('<mrow><mstyle mathcolor="#FF0000"><mrow><mfrac><mrow><mstyle mathcolor="currentColor"><mrow><mi>a</mi></mrow></mstyle></mrow><mrow><mi>b</mi></mrow></mfrac></mrow></mstyle></mrow>');
  });

  it("keeps fixed brackets at their natural size", () => {
    expect(draw(`<m:d><m:dPr><m:grow m:val="0"/></m:dPr><m:e>${run("x")}</m:e></m:d>`)).toBe('<mrow><mrow><mo stretchy="false">(</mo><mrow><mi>x</mi></mrow><mo stretchy="false">)</mo></mrow></mrow>');
  });

  it("reports the base size and whether LaTeX alone looks the same", () => {
    const size = (value: number) => `<w:sz w:val="${value}"/>`;
    expect(ommlAppearance(read(run("ab", size(28))))).toEqual({ fontSize: 14, formatted: false });
    expect(ommlAppearance(read(`${run("ab")}${run("c", size(28))}`))).toEqual({ fontSize: undefined, formatted: true });
    expect(ommlAppearance(read(run("a", color("FF0000"))))).toEqual({ fontSize: undefined, formatted: true });
    expect(ommlAppearance(read(run("a", '<w:lang w:val="en-US"/>')))).toEqual({ fontSize: undefined, formatted: false });
  });
});
