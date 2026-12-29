import { readdirSync, readFileSync } from "node:fs";
import { mathTemplates } from "@quirekit/math";
import { describe, expect, it } from "vitest";
import { latexToOmml } from "../latex";
import { ommlFingerprint } from "../compare";
import { ommlToLatex } from "../omml-to-latex";
import { formula, sampleFormulas as formulas } from "../test-support/word";

const samples = new URL("../../../math/test-support/word/automation/", import.meta.url);

/** How many of Word's own structures carry settings that LaTeX alone cannot rebuild. */
const detailed: Readonly<Record<string, number>> = { "w1-accent.xml": 1, "w1-box.xml": 4, "w1-delimiter.xml": 1, "w1-function.xml": 1, "w1-matrix.xml": 1, "w1-nary.xml": 1, "w1-scripts.xml": 1 };

describe("strict OMML to LaTeX", () => {
  it("converts every formula Word built from LaTeX input", () => {
    const results = formulas("w2-latex-input.xml").map(ommlToLatex);
    expect(results).toHaveLength(50);
    expect(results.filter(result => !result.ok)).toEqual([]);
  });

  it.each(readdirSync(samples).filter(name => /^w1-.*\.xml$/u.test(name) && !name.includes("mathPr")))("classifies the Word structures of %s", (file) => {
    const failures = formulas(file).map(ommlToLatex).filter(result => !result.ok);
    expect(failures).toEqual(Array.from({ length: detailed[file] ?? 0 }, () => ({ ok: false, reason: "公式含有 LaTeX 无法表达的 Word 设置" })));
  });

  it("converts back every formula QuireKit writes", () => {
    for (const template of mathTemplates) {
      for (const display of [false, true]) {
        const encoded = latexToOmml(template.preview ?? template.pattern.replace("◊", ""), { display });
        if (!encoded.ok || encoded.losses.length > 0) continue;
        expect(ommlToLatex(encoded.element), `${template.id} ${display}`).toMatchObject({ ok: true });
      }
    }
  });

  it("accepts Word's implicit defaults and rejects a changed rebuild", () => {
    // Word's own ∑ omits the limit location that QuireKit writes explicitly.
    const sum = { "m:oMath": [{ "m:nary": [{ "m:naryPr": [{ "m:chr": [], ":@": { "@_m:val": "∑" } }] }, { "m:sub": [] }, { "m:sup": [] }, { "m:e": [{ "m:r": [{ "m:t": [{ "#text": "a" }] }] }] }] }] };
    expect(ommlToLatex(sum)).toEqual({ ok: true, latex: "\\sum_{}^{}{a}" });
    expect(ommlToLatex({ "m:oMath": [{ "m:r": [{ "w:rPr": [{ "w:color": [], ":@": { "@_w:val": "FF0000" } }] }, { "m:t": [{ "#text": "x" }] }] }] }))
      .toEqual({ ok: false, reason: "公式文字带有 Word 字符格式（如颜色、字号或加粗）" });
  });

  it("treats WPS's minus sign and upright normal text as Word's equivalent forms", () => {
    const run = (text: string, properties: object[] = []) => ({ "m:r": [...(properties.length === 0 ? [] : [{ "m:rPr": properties }]), { "m:t": [{ "#text": text }] }] });
    const nor = { "m:nor": [] }, upright = { "m:sty": [], ":@": { "@_m:val": "p" } };
    const word = { "m:oMath": [run("-x"), run("if", [nor])] };
    const wps = { "m:oMath": [run("\u2212x"), run("if", [nor, upright])] };
    expect(ommlFingerprint(wps)).toBe(ommlFingerprint(word));
    expect(ommlToLatex(wps)).toEqual({ ok: true, latex: "-x\\text{if}" });
    // Inside normal text the two characters stay distinct.
    expect(ommlFingerprint({ "m:oMath": [run("\u2212", [nor])] })).not.toBe(ommlFingerprint({ "m:oMath": [run("-", [nor])] }));
  });

  it("needs the original of a formula with tracked changes inside", () => {
    const xml = readFileSync(new URL("w3-revisions.xml", samples), "utf8");
    const partial = formula(xml.match(/<case kind="partial-edit">.*?<m:oMath>(.*?)<\/m:oMath>/su)![1]!);
    expect(ommlToLatex(partial)).toEqual({ ok: false, reason: "公式含有 LaTeX 无法表达的 Word 设置" });
  });

  it("decodes Word equation arrays with a single alignment column even when maxDist is omitted", () => {
    const piecewiseXml = `<m:r><m:t>f</m:t></m:r><m:d><m:dPr/><m:e><m:r><m:t>x</m:t></m:r></m:e></m:d><m:r><m:t>=</m:t></m:r><m:d><m:dPr><m:begChr m:val="{"/><m:endChr m:val=""/></m:dPr><m:e><m:eqArr><m:eqArrPr/><m:e><m:r><m:t>x,&amp;x≥0</m:t></m:r></m:e><m:e><m:r><m:t>-x,&amp;x&lt;0</m:t></m:r></m:e></m:eqArr></m:e></m:d>`;
    const piecewise = formula(piecewiseXml);
    expect(ommlToLatex(piecewise)).toEqual({
      ok: true,
      latex: "f\\left(x\\right)=\\left\\{\\begin{aligned}x,&x\\ge 0 \\\\ -x,&x<0\\end{aligned}\\right."
    });

    // Without maxDist Word keeps several alignment columns together.
    const multiXml = `<m:eqArr><m:eqArrPr/><m:e><m:r><m:t>a&amp;=b&amp;c&amp;=d</m:t></m:r></m:e></m:eqArr>`;
    expect(ommlToLatex(formula(multiXml))).toEqual({ ok: true, latex: "\\begin{alignedat}{2}a&=b&c&=d\\end{alignedat}" });

    // An ampersand inside normal text is literal, not an alignment marker.
    const literalAmpXml = `<m:eqArr><m:eqArrPr/><m:e><m:r><m:rPr><m:nor/></m:rPr><m:t>a&amp;b</m:t></m:r></m:e></m:eqArr>`;
    expect(ommlToLatex(formula(literalAmpXml))).toEqual({
      ok: true,
      latex: "\\begin{gathered}\\text{a\\&b}\\end{gathered}"
    });
  });

  it("keeps spacing, vertical-bar matrices and unusual function names editable", () => {
    const decode = (xml: string) => ommlToLatex(formula(xml));
    expect(decode("<m:r><m:t>a\u2004b</m:t></m:r>")).toEqual({ ok: true, latex: "a\\;b" });
    for (const environment of ["vmatrix", "Vmatrix", "pmatrix", "bmatrix", "Bmatrix"]) {
      const omml = latexToOmml(`\\begin{${environment}}a&b\\\\c&d\\end{${environment}}`);
      if (!omml.ok) throw new Error(environment);
      expect(ommlToLatex(omml.element)).toMatchObject({ ok: true, latex: expect.stringContaining(`\\begin{${environment}}`) });
    }
    for (const name of ["constructor", "toString"]) {
      expect(decode(`<m:func><m:fName><m:r><m:rPr><m:sty m:val="p"/></m:rPr><m:t>${name}</m:t></m:r></m:fName><m:e><m:r><m:t>x</m:t></m:r></m:e></m:func>`))
        .toEqual({ ok: true, latex: `\\operatorname{${name}}{x}` });
    }
  });
});
