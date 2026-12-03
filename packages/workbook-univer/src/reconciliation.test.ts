import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "./index";

/** @param records - Authored typed ledger rows. @returns Sparse fixture cells. */
function cells(records: readonly (readonly (string | number)[])[]) {
  return records.flatMap((values, row) => values.map((value, column) => ({
    row, column, input: { kind: "value" as const, value }
  })));
}

it("keeps the original precision in native reconciliation formulas with large and small mixed-currency amounts", async () => {
  const seed: WorkbookSnapshot = { version: 1, id: "precise-reconciliation", revision: 0, name: "Precision", sheets: [
    { id: "main", name: "Main", cells: cells([["Key", "Expected", "Currency"],
      ["LARGE", 4_500_000_000_100, "USD"], ["OTHER", 20, "EUR"], ["Pending", "金额待定", "USD"]]) },
    { id: "ledger", name: "Ledger", cells: cells([
      ["Transaction", "Key", "Amount", "Currency"], ["Big", "LARGE", 4_500_000_000_000, "USD"],
      ...Array.from({ length: 160 }, (_, index) => ["Small " + index, "LARGE", 0.01, "USD"]),
      ["Additional", "OTHER", 10, "EUR"], ["No match", "Orphan", 0.11, "USD"]
    ]) }
  ] };
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const target = parseWorkbookRange("main", "A1:C4");
  const options = { ledger: { sheetId: "ledger", range: "A1:D164" }, primaryKey: "A", primaryAmount: "B",
    ledgerId: "A", ledgerKey: "B", ledgerAmount: "C", currencies: { primary: "C", ledger: "D" } };
  try {
    const preview = workbook.previewTableAssembly(target, { kind: "reconcileTables", options });
    expect(preview.reconciliation?.totals).toEqual([
      { currency: "EUR", expected: 20, matched: 10, difference: 10, unmatched: 0 },
      { currency: "USD", expected: 4_500_000_000_100, matched: 4_500_000_000_001.6, difference: 98.4, unmatched: 0.11 }
    ]);
    const receipt = await workbook.commit(workbook.prepare({ operationId: "reconcile-cents", baseRevision: 0,
      commands: [{ name: "reconcileTables", target, params: options }] }).id);
    const sheetId = receipt.tableAssemblyEffects![0]!.targets[0]!.sheetId;
    for (const [index, row] of [6, 7].entries()) {
      const { expected, matched, difference, unmatched } = preview.reconciliation!.totals[index]!;
      expect([2, 3, 4, 5].map(column => workbook.readCell({ sheetId, row, column }).result)).toEqual(
        [expected, matched, difference, unmatched].map(value => ({ status: "value", value }))
      );
    }
    expect(workbook.readCell({ sheetId, row: 1, column: 4 }).result).toEqual({ status: "value", value: 98.4 });
  } finally { await workbook.close(); }
});
