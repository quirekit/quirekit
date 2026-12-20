import { openWorkbook, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it, vi } from "vitest";
import { openUniverWorkbookCalculation } from "../../calculation";

/** @returns Numeric rows followed by a formula that depends on the first and last records. */
function source(): WorkbookSnapshot {
  const cells = Array.from({ length: 20000 }, (_, row) => ({ row, column: 0, input: { kind: "value" as const, value: row + 1 } }));
  return { id: "input", name: "Input", version: 1, revision: 0, sheets: [
    { id: "orders", name: "Orders", cells: [...cells, { row: 20000, column: 0, input: { kind: "formula", formula: "=A1+A20000" } }] }
  ] };
}

it("abandons cancelled projection data before installing a unit and computes the whole sheet on retry", async () => {
  const abort = new DOMException("Cancelled", "AbortError");
  const options = { calculation: openUniverWorkbookCalculation };
  await expect(openWorkbook(source(), { ...options, yieldDuringOpen: async () => { throw abort; } })).rejects.toBe(abort);
  const yieldDuringOpen = vi.fn(async () => {});
  const book = await openWorkbook(source(), { ...options, yieldDuringOpen });
  try {
    expect(yieldDuringOpen).toHaveBeenCalledOnce();
    expect(book.readCell({ sheetId: "orders", row: 20000, column: 0 }).result).toEqual({ status: "value", value: 20001 });
  } finally { await book.close(); }
});
