import { expect, it } from "vitest";
import { createWorkbookRowInputValidator } from "./row-local";

const validate = createWorkbookRowInputValidator({
  version: 1, id: "invoice", name: "Orders", revision: 0, sheets: [
    { id: "data", name: "明细", cells: [] }, { id: "rates", name: "税'率", cells: [] }
  ]
});

/** @param formula - Proposed expression on row two. */
function check(formula: string): void {
  validate(1, { kind: "formula", formula });
}

it.each([
  "=ROUND(B2*C2,2)", "=round( ($A2 + B$2) * '税''率'!$B$2, -1 )", "=SUM(C2:D2)", "=SUM($A2:$AF$2)",
  "=ROUND(SUM(A2:D2)/2,0)", "=SUM('税''率'!A2:B2)+SUM(D2:E2)", "=-12.5E-2*(C2+1)", "=((A2))"
])("proves every reference is a bounded scalar row dependency in %s", formula => {
  expect(() => check(formula)).not.toThrow();
});

it.each([
  "=SUM(C2:D3)", "=SUM(C1:D2)", "=SUM(B2:'税''率'!D2)", "=SUM('未知'!A2:B2)", "=SUM(A:A)", "=SUM(A2:AG2)",
  "=SUM(A2:AF2)+1", "=SUM(XFD2:XFE2)", "=A2:Z2", "=SUM(INDIRECT(A2))", "=SUM(A2:B2)+OFFSET(A2,1,0)",
  "=SUM(B2:C2,D1)", "=ROUND(A2:B2,1)", "=ROUND(1,A2)", "=ROUND(A2,16)", "=ROUND(A2,2,3)", "=ROUND(A2,2",
  "=ROUND(A2*'税''率'!A3,2)", "=ROUND([file.xlsx]Sheet!B2,2)", "=ROUND((A2 B2),0)", "=ROUND(NOW(),1)",
  "=SUM(A2:B2) C2", "=SUM(A2:B2)#", "=SUM(A2:B2)/", "=ROUND(A2,0)B2", "=(((A2)", "=(((((((((B2)))))))))"
])("refuses ambiguous, unsupported or excessive row expressions in %s", formula => {
  expect(() => check(formula)).toThrow(/同一行/u);
});
