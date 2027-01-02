import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "../../calculation";

// Formula2 observations in Excel for Mac 16.115.2, Chinese (China) currency settings.
const probes = [
  ["=XIRR({-1000,300,850},{43831,44013,44197})", 0.17487097382545475],
  ["=XIRR({-1000,300,850},{43831,44013,44197},0.3)", 0.17487097531557089],
  ["=XIRR({-100;110},{44927;45292})", 0.09999999403953552],
  ["=XIRR({-100;80},{44927;45292})", -0.20000000074505808],
  ['=LEFT("🐱cat",2)', "🐱c"],
  ['=RIGHT("cat🐱",1)', "🐱"],
  ['=REGEXTEST("a1","(?<=a)[0-9]")', true],
  ['=_xlfn.REGEXTEST("a1","(?<=a)[0-9]")', true],
  ['=REGEXMATCH("abc","^a")', true],
  ['=LEFT("REGEXTEST(123456789012345678)",10)', "REGEXTEST("],
  ['=REGEXEXTRACT("ID123","(?<=ID)[0-9]+")', "123"],
  ['=REGEXEXTRACT("abc","a([b])c")', "abc"],
  ["=ROWS(TRIMRANGE(B1:B8))", 5],
  ["=SUM(TRIMRANGE(B1:B8))", 10],
  ["=ROWS(TRIMRANGE(B1:B8,1))", 8],
  ["=TDIST(2,8,2)", 0.08051623795726262],
  ["=T.DIST.2T(2,8)", 0.08051623795726262],
  ["=T.DIST.RT(2,8)", 0.04025811897863131],
  ["=T.DIST.RT(-1,2)", 0.7886751345948129],
  ["=T.INV(0.95,8)", 1.8595480375308975],
  ["=T.INV(0.01,7)", -2.997951566868529],
  ["=T.INV.2T(0.05,8)", 2.306004135204167],
  ["=CONFIDENCE.T(0.05,3,30)", 1.1202184102743007],
  ["=GAMMA(4.5)", 11.63172839656745],
  ["=GAMMA(-0.5)", -3.544907701811032],
  ["=IMSECH(\"3+4i\")", "-0.065294027857947+0.0752249603027732i"],
  ["=IMSECH(\"-1.5+2j\")", "-0.207976611189796+0.411333025367749j"],
  ["=IMSECH(0)", "1"],
  ['=IMSECH("3+i")', "0.0540446576423633-0.0837533280462231i"],
  ['=IMSECH("1.5-2.5i")', "-0.364130793588459+0.246212835879771i"],
  ['=IMSECH("5+1i")', "0.00728166229072838-0.011339487429296i"],
  ['=IMSECH("3.1+4j")', "-0.0590463927832947+0.0680882474642148j"],
  ['=IMSECH("360")', "9.01605413121348E-157"],
  ["=VALUETOTEXT(1.2345678901234567)", "1.23456789012345"],
  ['=VALUETOTEXT("12345678901234567890")', "12345678901234567890"],
  ["=1.0000000000000002=1", true],
  ["=SUM({1.23456789012345679,2})", 3.23456789012345],
  ["=VALUETOTEXT(A1)", "1"],
  ["=VALUETOTEXT(TRUE,1)", "TRUE"],
  ["=VALUETOTEXT(NA(),1)", "#N/A"],
  ['=VALUETOTEXT("test""a",1)', '"test""a"'],
  ["=VALUETOTEXT(1/3)", "0.333333333333333"],
  ["=VALUETOTEXT(3.7E-13,1)", "0.00000000000037"],
  ["=VALUETOTEXT(1E-6/3)", "3.33333333333333E-07"],
  ["=DOLLAR(1234.56,1)", "¥1,234.6"],
  ["=DOLLAR(-0.4,0)", "(¥0)"],
  ["=DOLLAR(-0.005,2)", "(¥0.01)"],
  ["=DOLLAR(125,-1)", "¥130"],
  ["=DOLLAR(1/3,20)", "¥0.33333333333333300000"],
  ["=DOLLAR(-1,-2)", "¥0"],
  ["=DOLLAR(1.005)", "¥1.01"],
  ["=YEARFRAC(DATE(2021,2,28),DATE(2021,3,31),0)", 31 / 360],
  ["=YIELD(45292,46387,0.04,98,100,2,0)", 0.04723422476099217],
  ["=YIELD(45292,46387,0.04,98,100,2,3)", 0.0472341445542382],
  ["=ODDFPRICE(44013,45658,43831,44197,0.04,0.05,100,2,0)", 95.96578674757257],
  ["=ODDFYIELD(44013,45658,43831,44197,0.04,96,100,2,0)", 0.04991231313072175],
  ["=ODDFPRICE(44013,45658,43831,44197,0.04,0.05,100,2,2)", 95.91149134562207],
  ["=ODDLPRICE(44927,45230,44800,0.04,0.05,100,2,0)", 99.13422222222222],
  ["=ODDLYIELD(44927,45230,44800,0.04,96,100,2,0)", 0.09023277042446372],
  ["=ODDLPRICE(45352,45535,45046,0.04,0.05,100,2,1)", 99.43062774890045],
  ["=ODDLPRICE(44927,45230,44800,0.04,0.05,100,2,4)", 99.14762560934049]
] as const;
const errors = [
  ["=XIRR({-100;110},{44927;45292},-0.1)", "#NUM!"],
  ['=REGEXTEST("abc","[")', "#VALUE!"], ['=REGEXMATCH("abc","[")', "#REF!"],
  ['=REGEXEXTRACT("id123","(?<=ID)[0-9]+")', "#N/A"],
  ["=TRIMRANGE(B7:B8)", "#REF!"],
  ["=DOLLAR(1,128)", "#VALUE!"], ["=T.INV(0,5)", "#NUM!"], ["=GAMMA(-1)", "#NUM!"], ["=CONFIDENCE.T(0.05,3,1)", "#DIV/0!"],
  ["=IMSECH(TRUE)", "#VALUE!"], ["=VALUETOTEXT(12,2)", "#VALUE!"], ["=T.DIST.2T(NA(),5)", "#N/A"],
  ["=ODDFPRICE(44014,45658,44013,44197,0.04,0.05,100,2,0)", "#NUM!"]
] as const;

/** @param formulas - One expression per row of column C.
 * @param dateSystem - Date origin used by the workbook.
 * @returns A real calculation session with input series in A and B. */
function open(formulas: readonly string[], dateSystem: WorkbookSnapshot["dateSystem"] = "1900") {
  return openWorkbook({ version: 1, revision: 0, id: "desktop", name: "Desktop", dateSystem,
    sheets: [{ id: "s", name: "Data", cells: [
      ...[1, 3, 1, 2, 3].flatMap((y, row) => [row + 1, y].map((value, column) =>
        ({ row, column, input: { kind: "value" as const, value } }))),
      ...formulas.flatMap((formula, row) => formula ? [{ row, column: 2, input: { kind: "formula" as const, formula } }] : [])
    ] }]
  }, { calculation: openUniverWorkbookCalculation });
}

it("matches Excel values, types and calculation errors", async () => {
  const book = await open([...probes, ...errors].map(([formula]) => formula));
  try {
    probes.forEach(([formula, expected], row) => {
      const { result } = book.readCell({ sheetId: "s", row, column: 2 });
      if (typeof expected === "number" && result.status === "value" && typeof result.value === "number") {
        expect.soft(Math.abs(expected - result.value), formula).toBeLessThanOrEqual(Math.max(1e-12, 1e-10 * Math.abs(expected)));
      } else expect.soft(result, formula).toEqual({ status: "value", value: expected });
    });
    errors.forEach(([formula, code], row) => {
      expect.soft(book.readCell({ sheetId: "s", row: probes.length + row, column: 2 }).result, formula)
        .toEqual({ status: "error", code });
    });
  } finally { await book.close(); }
});

it("recalculates both LINEST coefficients and broadcasts independent rows and columns", async () => {
  const book = await open(["=LINEST(B1:B5,A1:A5)", "=T.DIST.2T({2;3},{8,10})", "", "=VALUETOTEXT(A1:A3)"]);
  try {
    const cell = (row: number, column: number) => book.readCell({ sheetId: "s", row, column });
    expect.soft(cell(0, 2).spill).toMatchObject({ endColumn: 3, endRow: 0 });
    expect.soft(cell(0, 3).result).toEqual({ status: "value", value: 1.1 });
    expect.soft(cell(1, 2).spill).toMatchObject({ endColumn: 3, endRow: 2 });
    expect.soft(cell(5, 2).result).toEqual({ status: "value", value: "3" });
    const prepared = book.prepare({ operationId: "edit", baseRevision: 0, commands: [
      { name: "setCells", target: parseWorkbookRange("s", "B1"), params: { value: 2 } }
    ] });
    await book.commit(prepared.id);
    expect.soft(cell(0, 3).result).toEqual({ status: "value", value: expect.closeTo(1.9, 12) });
    await book.undo("restore");
    expect.soft(cell(0, 3).result).toEqual({ status: "value", value: 1.1 });
  } finally { await book.close(); }
});

it("uses the workbook date system for month ends", async () => {
  const book = await open(["=ODDLPRICE(43465,43768,43338,0.04,0.05,100,2,0)"], "1904");
  try {
    const { result } = book.readCell({ sheetId: "s", row: 0, column: 2 });
    expect(result).toMatchObject({ status: "value", value: expect.closeTo(99.13422222222222, 9) });
  } finally { await book.close(); }
});

it("distinguishes missing array members from error text in the same spill position", async () => {
  const book = await open(["=T.DIST.2T({1;2},{10;9;8})", "", "", "=VALUETOTEXT({1;#N/A})", "",
    "=T.INV({0.95;0},8)", "", "=ISERROR(C3)", "=ISTEXT(C5)"]);
  try {
    const cell = (row: number) => book.readCell({ sheetId: "s", row, column: 2 }).result;
    expect.soft(cell(2)).toEqual({ status: "error", code: "#N/A" });
    expect.soft(cell(4)).toEqual({ status: "value", value: "#N/A" });
    expect.soft(cell(6)).toEqual({ status: "error", code: "#NUM!" });
    expect.soft(cell(7)).toEqual({ status: "value", value: true });
    expect.soft(cell(8)).toEqual({ status: "value", value: true });
  } finally { await book.close(); }
});
