import { strFromU8, unzipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";
import { prefixXlsxFormulaFunctions } from "./prefix";

it("encodes local parameters only inside their lexical scope and only once", () => {
  const formula = `SUM(MAP(D2:D4,LAMBDA(x,x*2)),x,'x'!A2,"x _xlpm.x",T[x])`;
  const native = `SUM(_xlfn.MAP(D2:D4,_xlfn.LAMBDA(_xlpm.x,_xlpm.x*2)),x,'x'!A2,"x _xlpm.x",T[x])`;
  expect(prefixXlsxFormulaFunctions(formula)).toBe(native);
  expect(prefixXlsxFormulaFunctions(native)).toBe(native);
  expect(prefixXlsxFormulaFunctions("LET(rate,rate,LAMBDA(x,rate*x+x!B1+SUM(X:X)+X$2)(4))"))
    .toBe("_xlfn.LET(_xlpm.rate,rate,_xlfn.LAMBDA(_xlpm.x,_xlpm.rate*_xlpm.x+x!B1+SUM(X:X)+X$2)(4))");
});

it("prefixes only unqualified future calls, including nested calls after an array constant", () => {
  const formula = String.raw`SUM(XLOOKUP(2,{1,2},{10,20}), _xlfn.XOR(TRUE,FALSE), 'XLOOKUP(''s'!A1, "TEXTJOIN(""x"")", T[XLOOKUP(], Data!XLOOKUP(1), FILTER(A1:A2,B1:B2))`;
  expect(prefixXlsxFormulaFunctions(formula)).toBe(formula
    .replace("SUM(XLOOKUP", "SUM(_xlfn.XLOOKUP")
    .replace(" FILTER(", " _xlfn._xlws.FILTER("));
  expect(prefixXlsxFormulaFunctions("xlookup (1,A1:A2,B1:B2)")).toBe("_xlfn.xlookup (1,A1:A2,B1:B2)");
  expect(prefixXlsxFormulaFunctions("SUM(1,XLOOKUP)")).toBe("SUM(1,XLOOKUP)");
});

it("serializes a scalar future function and its calculation cache as a normal native cell", () => {
  const bytes = createXlsx({
    version: 1, id: "lookup", name: "Lookup", revision: 0,
    sheets: [{ id: "orders", name: "订单", cells: [
      { row: 0, column: 0, input: { kind: "formula", formula: '=XLOOKUP(2,{1,2},{10,20})' } }
    ] }]
  }, { result: () => ({ status: "value", value: 20 }) });
  expect(strFromU8(unzipSync(bytes)["xl/worksheets/sheet1.xml"]!)).toContain("<f>_xlfn.XLOOKUP(2,{1,2},{10,20})</f><v>20</v>");
  const file = openXlsx("Lookup", bytes);
  expect(file.snapshot.sheets[0]?.cells[0]?.input).toEqual({ kind: "formula", formula: '=_xlfn.XLOOKUP(2,{1,2},{10,20})' });
  expect(file.write(file.snapshot)).toEqual(bytes);
});
