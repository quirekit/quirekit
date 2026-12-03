import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "../../index";
import { readWorkbookDashboard } from "./read";

const seed = {
  version: 1, revision: 0, id: "dashboard-sample", name: "合成订单",
  sheets: [{ id: "orders", name: "Orders", cells: [
    ["区域", "金额"], ["华东", 10], ["华北", 50], ["华东", 30], ["华北", 20], ["华东", 60], ["华北", 40]
  ].flatMap((row, index) => row.map((value, column) => ({ row: index, column, input: { kind: "value" as const, value } }))) }]
} as const satisfies WorkbookSnapshot;
const orderRange = { sheetId: "orders", range: "A1:B7" };
const total = { kind: "field", field: 1, aggregate: "sum" } as const;

it("creates one worksheet with live metrics and grouped chart values, and undoes the source edit", async () => {
  const workbook = await openWorkbook(seed);
  try {
    const create = workbook.prepare({ operationId: "create-board", baseRevision: workbook.revision, commands: [{
      name: "createDashboard", target: parseWorkbookRange("orders", "A1"), params: {
        name: "销售仪表盘", components: [
          { kind: "metric", title: "金额合计", source: orderRange, measure: total },
          { kind: "chart", title: "按区域", source: orderRange, chartType: "column", category: 0, subtotal: true, measures: [total] }
        ]
      }
    }] });
    expect(workbook.worksheets()).toHaveLength(1);
    const receipt = await workbook.commit(create.id);
    const { id, dashboard } = workbook.worksheets()[1]!;
    expect(receipt.worksheetChanges?.[0]?.sheetId).toBe(id);
    /** @returns Dashboard contents calculated from the currently published source. */
    const data = () => readWorkbookDashboard(dashboard!, { read: workbook.readCell, hidden: workbook.isCellHidden });
    expect(data().map(card => card.data)).toEqual([
      { kind: "metric", value: 210 },
      { kind: "chart", categories: ["华东", "华北"], series: [{ name: "金额", values: [100, 110] }] }
    ]);
    await workbook.commit(workbook.prepare({ operationId: "change-source", baseRevision: workbook.revision, commands: [{
      name: "setCells", target: parseWorkbookRange("orders", "B7"), params: { value: 70 }
    }] }).id);
    expect(data()[0]?.data).toEqual({ kind: "metric", value: 240 });
    expect(data()[1]?.data).toMatchObject({ series: [{ values: [100, 140] }] });
    await workbook.undo("undo-source");
    expect(data()[0]?.data).toEqual({ kind: "metric", value: 210 });
    await workbook.undo("undo-board");
    expect(workbook.worksheets()).toHaveLength(1);
  } finally { await workbook.close(); }
});

it("rebinds the aggregate field after column insertion and keeps a missing source recoverable", async () => {
  const workbook = await openWorkbook({ ...seed, sheets: [...seed.sheets, { id: "board", name: "仪表盘", cells: [], dashboard: {
    components: [{ id: "00000000-0000-4000-8000-000000001101", kind: "metric", title: "合计", source: orderRange, measure: total }]
  } }] });
  /** @returns The retained amount card. */
  function card() { return workbook.worksheets().find(sheet => sheet.id === "board")!.dashboard!.components[0]!; }
  try {
    await workbook.commit(workbook.prepare({ operationId: "insert-field", baseRevision: workbook.revision, commands: [{
      name: "insertColumns", target: parseWorkbookRange("orders", "B1"), params: {}
    }] }).id);
    expect(card()).toMatchObject({ source: { range: "A1:C7" }, measure: { field: 2 } });
    await workbook.commit(workbook.prepare({ operationId: "delete-source", baseRevision: workbook.revision, commands: [{
      name: "deleteWorksheet", target: parseWorkbookRange("orders", "A1"), params: {}
    }] }).id);
    expect(card()).toMatchObject({ source: null });
    await workbook.undo("restore-board-source");
    expect(card()).toMatchObject({ source: { sheetId: "orders", range: "A1:C7" }, measure: { field: 2 } });
  } finally { await workbook.close(); }
});

it("authorizes a dashboard's source when preparing and publishing its definition", async () => {
  let sourceAllowed = false;
  const workbook = await openWorkbook(seed, { authorizeWrite: ranges => sourceAllowed || ranges.every(range => range.sheetId !== "orders") });
  const request = { baseRevision: 0, commands: [{
    name: "createDashboard", target: parseWorkbookRange("orders", "A1"), params: {
      name: "受控仪表盘", components: [{ kind: "metric", title: "合计", source: orderRange, measure: total }]
    }
  }] };
  try {
    expect(() => workbook.prepare({ ...request, operationId: "deny-source-at-prepare" })).toThrow(/permission/u);
    sourceAllowed = true;
    const prepared = workbook.prepare({ ...request, operationId: "revoke-before-publishing" });
    sourceAllowed = false;
    await expect(workbook.commit(prepared.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.revision).toBe(0);
    expect(workbook.worksheets()).toHaveLength(1);
  } finally { await workbook.close(); }
});
