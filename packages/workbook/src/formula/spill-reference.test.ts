import { expect, it } from "vitest";
import { formatWorkbookSpillReferences } from "./spill-reference";

it("rewrites spill operands without touching opaque formula content", () => {
  const authored = "=SUM(A1#, $B2#, C$3#, '测试'!$B$1#)";
  const stored = "=SUM(_xlfn.ANCHORARRAY(A1), _xlfn.ANCHORARRAY($B2), _xlfn.ANCHORARRAY(C$3), _xlfn.ANCHORARRAY('测试'!$B$1))";
  expect(formatWorkbookSpillReferences(authored, "function")).toEqual({ formula: stored, complete: true });
  expect(formatWorkbookSpillReferences(stored, "postfix")).toEqual({ formula: authored, complete: true });
  const opaque = '=IFERROR("A1# _xlfn.ANCHORARRAY(B2)",SUM(范例[#All], {"} C1#"}, #REF!))';
  expect(formatWorkbookSpillReferences(opaque, "function")).toEqual({ formula: opaque, complete: true });
  expect(formatWorkbookSpillReferences("=SUM(_xlfn.ANCHORARRAY(#REF!))", "postfix").formula).toBe("=SUM(#REF!)");
  expect(formatWorkbookSpillReferences("=SUM(_xlfn.ANCHORARRAY('测试'!#REF!))", "postfix")).toEqual({
    formula: "=SUM(#REF!)", complete: true
  });
});

it("keeps unsupported native spill references intact for source preservation", () => {
  for (const formula of ["=SUM(_xlfn.ANCHORARRAY(A1:B2))", "=SUM([Other.xlsx]数据!B2#)", "=SUM('一:二'!B2#)", "=SUM(XFE2#)"]) {
    expect(formatWorkbookSpillReferences(formula, "function")).toEqual({ formula, complete: false });
  }
});
