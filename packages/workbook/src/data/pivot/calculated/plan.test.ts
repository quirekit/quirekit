import { describe, expect, it } from "vitest";
import { planWorkbookPivot } from "../plan";
import type { WorkbookPivotCache, WorkbookPivotLayout } from "../types";

const cache: WorkbookPivotCache = {
  fields: ["地区", "渠道", "净 金额", "成本"],
  records: [["北", "线上", 40, 20], ["北", "线上", 60, 30], ["南", "线下", 20, 0]]
};
const settings: WorkbookPivotLayout = {
  rowFields: [0], columnFields: [1], filters: [],
  calculatedFields: [
    { name: "平方", formula: "='净 金额'^2" },
    { name: "比例", formula: "=IF(成本>0,ROUND(平方/成本,2),1/0)" }
  ],
  values: [{ field: 4, aggregate: "sum" }, { field: 5, aggregate: "sum" }]
};
const anchor = { sheetId: "report", row: 0, column: 0 };
const division = { kind: "error", code: "#DIV/0!" };

describe("PivotTable calculated fields", () => {
  it("evaluates source sums and dependencies for every intersection, including totals", () => {
    const { cells, headerRows } = planWorkbookPivot(cache, settings, anchor);
    expect(cells.slice(headerRows)).toEqual([
      ["北", 10000, 200, 0, division, 10000, 200],
      ["南", 0, division, 400, division, 400, division],
      ["总计", 10000, 200, 400, division, 14400, 288]
    ]);
  });

  it("uses hidden totals and passes a calculated error through a relative display", () => {
    const { cells, headerRows } = planWorkbookPivot(cache, { ...settings, totalRow: false, totalColumn: false,
      values: [{ field: 5, aggregate: "sum", display: { mode: "percentOfTotal" } }] }, anchor);
    expect(cells.slice(headerRows)).toEqual([["北", 200 / 288, division], ["南", division, division]]);
  });

  it("rejects cycles, undocumented references and calculated dimensions before planning output", () => {
    for (const [formula, error] of [["=比例", /循环/u], ["=A1", /A1/u], ["=INDIRECT(\"A1\")", /INDIRECT/u]] as const) {
      expect(() => planWorkbookPivot(cache, { ...settings,
        calculatedFields: [{ name: "平方", formula }, settings.calculatedFields![1]!] }, anchor)).toThrow(error);
    }
    expect(() => planWorkbookPivot(cache, { ...settings, rowFields: [4] }, anchor)).toThrow(/字段/u);
  });
});
