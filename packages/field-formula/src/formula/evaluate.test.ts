import { describe, expect, it } from "vitest";
import { analyzeFieldFormulaInstruction, createFieldFormulaInstruction, editFieldFormulaInstruction } from "./instruction";
import { evaluateFieldFormula } from "./evaluate";
import { readFieldFormulaNumber } from "./format";
import type { FieldFormulaResolver } from "../types";

/** @param instruction - Complete source. @param resolver - Optional sources. @returns Display outcome or the analysis failure. */
function run(instruction: string, resolver?: FieldFormulaResolver) {
  const analysis = analyzeFieldFormulaInstruction(instruction);
  return analysis.ok ? evaluateFieldFormula(analysis.formula!, resolver) : { ok: false, diagnostic: analysis.diagnostic };
}

describe("calculation formulas without an editor", () => {
  it.each([
    ["=1+2*3", "7"], ["=-2^2", "4"], ["=2*50%", "1"], ["=1/3", "0.33"], ["=AVERAGE(2,4,6)", "4"], ["=IF(1,75,0)", "75"],
    ["=MOD(-7,3)", "-1"], ["=ROUND(2.675,2)", "2.68"], ["=SUM(2,4,6)", "12"], ['=1234.5 \\# "#,##0.00"', "1,234.50"],
    ['=0.125 \\# "0.00%"', "0.13%"], ['=1.005 \\# "0.00" \\* MERGEFORMAT', "1.01"]
  ])("computes %s", (instruction, value) => { expect(run(instruction)).toEqual({ ok: true, value }); });

  it.each(["=SUM(1)", "=1+", "=SUM(A1:B)", "=Math.random()", "=1 \\# x##"])("rejects %s before evaluation", instruction => {
    expect(analyzeFieldFormulaInstruction(instruction).ok).toBe(false);
  });

  it("reads cells and directions only through the host resolver", () => {
    const resolver: FieldFormulaResolver = {
      name: name => ({ A1: 2, B2: 5 } as Record<string, number>)[name] ?? 0,
      range: expression => expression.kind === "direction" ? (expression.name === "ABOVE" ? [1, 2, 3] : []) : [2, 5]
    };
    expect(run("=SUM(ABOVE)", resolver)).toEqual({ ok: true, value: "6" });
    expect(run("=AVERAGE(A1:B2)", resolver)).toEqual({ ok: true, value: "3.5" });
    expect(run("=IF(A1>0,1,0)", resolver)).toEqual({ ok: true, value: "1" });
    expect(run("=SUM(ABOVE)")).toEqual({ ok: false, diagnostic: "missing-field-document-context" });
    expect(run("=1/0")).toEqual({ ok: false, diagnostic: "formula-division-by-zero" });
  });

  it("writes and edits instructions, keeping a general format switch", () => {
    expect(createFieldFormulaInstruction("SUM(ABOVE)", "0.00")).toBe('=SUM(ABOVE) \\# "0.00"');
    expect(createFieldFormulaInstruction("SUM(")).toBeUndefined();
    expect(editFieldFormulaInstruction('=1 \\* MERGEFORMAT', "2+2", null)).toBe("=2+2 \\* MERGEFORMAT");
  });

  it.each([["1,234.5", 1234.5], ["-3", -3], ["50%", 0.5], ["abc", undefined], ["1,23", undefined]])("reads cell text %s as a number", (text, value) => {
    expect(readFieldFormulaNumber(text)).toBe(value);
  });
});
