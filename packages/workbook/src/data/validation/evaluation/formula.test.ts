import { describe, expect, it } from "vitest";
import { copyWorkbookValidationFormula, rebaseWorkbookValidationFormula } from "./formula";

describe("positioned validation formulas", () => {
  it("rebases cell, mixed and full-axis references without changing names or data in quotes", () => {
    const formula = '=AND(' + "'销售 区域'!$D5>=E$4" + ',COUNTIF(A:A,A5)=1,SUM(4:4)>0,LOG10(X5)>0,"A5"="A5",NamedLimit>SHEET2!B7,SUM(K7#)>0)';
    expect(rebaseWorkbookValidationFormula(formula, 2, 1)).toBe(
      '=AND(' + "'销售 区域'!$D7>=F$4" + ',COUNTIF(B:B,B7)=1,SUM(6:6)>0,LOG10(Y7)>0,"A5"="A5",NamedLimit>SHEET2!C9,SUM(L9#)>0)');
    expect(rebaseWorkbookValidationFormula("=$A1+XFD1", -1, 1)).toBe("=#REF!+#REF!");
    expect(rebaseWorkbookValidationFormula("=AND(A2<=$A$1,TRUE)", 0, 0)).toBe("=AND(A2<=$A$1,TRUE)");
  });

  it.each(["=ISNUMBER('[Elsewhere.xlsx]List'!A1)", "=Sheet1:Sheet3!A1", "=SUM(Table1[Amount])", "=SUM({1,2})", "=AND(A1", "=WEBSERVICE(A1)"])(
    "rejects unsupported validation syntax in %s", formula => expect(() => copyWorkbookValidationFormula(formula)).toThrow()
  );
});
