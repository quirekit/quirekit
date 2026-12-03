import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSession, type WorkbookSnapshot, type WorkbookValue } from "../index";

/** @param records - Source records with no implicit numeric conversion. @returns Sparse typed cells. */
function cells(records: readonly (readonly WorkbookValue[])[]) {
  return records.flatMap((fields, row) => fields.map((value, column) => ({ row, column, input: { kind: "value" as const, value } })));
}

const seed: WorkbookSnapshot = { id: "reconcile", name: "订单与结算", version: 1, revision: 0, sheets: [
  { id: "orders", name: "订单", cells: cells([
    ["订单号", "应收", "币种"], ["0007", 1000, "cny"], ["0008", 250, "CNY"], ["0009", 120, "CNY"],
    ["0007", 10, "USD"], [7, 20, "CNY"], ["Dup", 45, "CNY"], ["Dup", 45, "CNY"], ["Bad", "250 元", "CNY"]
  ]) },
  { id: "ledger", name: "回款流水", cells: cells([
    ["流水号", "订单号", "回款", "币种"], ["T1", "0007", 600, "CNY"], ["T2", "0007", 401.005, "CNY"],
    ["Refund", "0007", -1.005, "CNY"], ["T3", "0008", 200, "CNY"], ["Orphan", "0010", 35, "CNY"],
    ["Mismatch", "0008", 5, "USD"], ["FX", "0007", 9, "USD"], ["Typed", 7, 3, "CNY"],
    ["Same", "0008", 250, "CNY"], ["Same", "0008", 250, "CNY"], ["BadAmt", "0009", "250元", "CNY"], ["DupOrder", "Dup", 42, "CNY"]
  ]) }
] };
const target = parseWorkbookRange("orders", "A1:C9");
const options = { ledger: { sheetId: "ledger", range: "A1:D13" }, primaryKey: "A", primaryAmount: "B",
  ledgerId: "A", ledgerKey: "B", ledgerAmount: "C", currencies: { primary: "C", ledger: "D" }, name: "核对结果", detailName: "核对明细" };
const action = { kind: "reconcileTables" as const, options };

/** @param workbook - Workbench authority. @param sheetId - Generated sheet. @param a1 - Cell to inspect. @returns Its canonical input. */
function input(workbook: WorkbookSession, sheetId: string, a1: string) {
  const { startRow: row, startColumn: column } = parseWorkbookRange(sheetId, a1);
  return workbook.readCell({ sheetId, row, column }).input;
}

it("reconciles one to many with exact typed keys, refunds, duplicate quarantine and separate currencies", async () => {
  let allowWrites = true;
  const workbook = await openWorkbook(seed, { authorizeWrite: ranges => allowWrites && ranges.every(range => range.sheetId !== "orders" && range.sheetId !== "ledger") });
  try {
    const preview = workbook.previewTableAssembly(target, action);
    expect(preview).toMatchObject({ outputs: [{ name: "核对结果" }, { name: "核对明细" }], reconciliation: {
      primaryRows: 8, ledgerRows: 12, matchedRows: 6, unmatchedRows: 2, flaggedRows: 4, invalidPrimaryRows: 3,
      totals: [{ currency: "CNY", expected: 1390, matched: 1203, difference: 187, unmatched: 35 },
        { currency: "USD", expected: 10, matched: 9, difference: 1, unmatched: 5 }]
    } });
    const commands = [{ name: "reconcileTables", target, params: options }];
    const blocked = workbook.prepare({ operationId: "before-permission-change", baseRevision: 0, commands });
    expect(blocked.tableAssemblyEffects?.[0]).toMatchObject({ kind: "reconcileTables", reconciliation: preview.reconciliation });
    expect(workbook.worksheets()).toHaveLength(2);
    allowWrites = false;
    await expect(workbook.commit(blocked.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.revision).toBe(0);
    allowWrites = true;
    const accepted = workbook.prepare({ operationId: "create-results", baseRevision: 0, commands });
    const receipt = await workbook.commit(accepted.id);
    const [main, detail] = receipt.tableAssemblyEffects![0]!.targets.map(range => range.sheetId);
    expect(input(workbook, main!, "A2")).toEqual({ kind: "value", value: "0007" });
    expect(input(workbook, main!, "D2")).toEqual({ kind: "formula", formula: "=SUMPRODUCT(ROUND('核对明细'!$D$2:$D$4*100,0))/100" });
    expect(input(workbook, main!, "E2")).toEqual({ kind: "formula", formula: "=(ROUND(C2*100,0)-ROUND(D2*100,0))/100" });
    expect(input(workbook, main!, "F3")).toEqual({ kind: "value", value: "待核对" });
    expect(input(workbook, detail!, "D3")).toEqual({ kind: "value", value: 401.01 });
    expect(input(workbook, detail!, "D4")).toEqual({ kind: "value", value: -1.01 });
    expect(workbook.readHyperlink({ sheetId: main!, row: 1, column: 7 })).toMatchObject({ target: {
      kind: "worksheet", range: parseWorkbookRange("orders", "A2")
    } });
    expect(workbook.readHyperlink({ sheetId: main!, row: 1, column: 8 })).toMatchObject({ target: {
      kind: "worksheet", range: parseWorkbookRange(detail!, "A2:F4")
    } });
    expect(workbook.snapshot().sheets.filter(sheet => sheet.id === "orders" || sheet.id === "ledger")).toEqual(seed.sheets);
    await workbook.undo("undo-reconciliation");
    expect(workbook.snapshot().sheets).toEqual(seed.sheets);
    await workbook.redo("redo-reconciliation");
    expect(workbook.readHyperlink({ sheetId: detail!, row: 1, column: 5 })).toMatchObject({ target: {
      kind: "worksheet", range: parseWorkbookRange("ledger", "A2")
    } });
  } finally { await workbook.close(); }
});
