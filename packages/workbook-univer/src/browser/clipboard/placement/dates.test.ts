// @vitest-environment happy-dom

import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, workbookDateSerial, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "../../../calculation";
import { writeClipboardTable } from "../html/write";
import { copyGridClipboard } from "../payload";
import { planGridClipboardPaste } from "../plan";

/** @param address - Local A1 notation. @returns A range on the ledger. */
const range = (address: string) => parseWorkbookRange("sheet", address);

/** @param dateSystem - Source or target epoch. @param fields - Input and display pattern in each column.
 * @returns A ledger whose dates and ordinary numbers can have identical underlying values. */
function ledger(dateSystem: "1900" | "1904", fields: [number | string, string][] = []): WorkbookSnapshot {
  return { version: 1, revision: 0, id: "ledger", name: "Ledger", dateSystem, sheets: [{
    id: "sheet", name: "Sheet",
    cells: fields.map(([value], column) => ({ row: 0, column, input: { kind: "value", value } })),
    formats: fields.map(([, numberFormat], column) => ({ row: 0, column, format: { numberFormat } }))
  }] };
}

const date = "yyyy-mm-dd";
const epoch = workbookDateSerial(1904, 1, 1, "1900");

it("keeps calendar values separate from amounts, clocks, durations, quoted units and text when transposing and repeating", async () => {
  const source = await openWorkbook(ledger("1900", [[epoch, date], [epoch, "#,##0"], [0.5, "hh:mm"],
    [2.5, "[h]:mm"], [epoch, '0 "days"'], ["1904-01-01", date], [epoch + 0.25, date + " hh:mm"]]));
  const target = await openWorkbook(ledger("1904"));
  try {
    const { data, text } = copyGridClipboard([range("A1:G1")], source, 100);
    const commands = planGridClipboardPaste("paste-transpose", data, text, target, range("B2:C8"));
    await target.commit(target.prepare({ operationId: "transpose", baseRevision: 0, commands }).id);
    for (const column of [1, 2]) {
      const actual = Array.from({ length: 7 }, (_, row) => target.readCell({ sheetId: "sheet", row: row + 1, column }).input);
      expect(actual).toEqual([0, epoch, 0.5, 2.5, epoch, "1904-01-01", 0.25].map(value => ({ kind: "value", value })));
    }
  } finally { await source.close(); await target.close(); }
});

it("uses source date masks for cached values and shares the visible calendar text with other applications", async () => {
  const day = workbookDateSerial(2024, 2, 29, "1904");
  const seed = ledger("1904", [[day + 0.5, date + " hh:mm"], [0, date]]);
  const sheet = seed.sheets[0]!;
  const source = await openWorkbook({ ...seed, sheets: [{ ...sheet, cells: [sheet.cells[0]!,
    { row: 0, column: 1, input: { kind: "formula", formula: "=A1+1" } }] }] }, { calculation: openUniverWorkbookCalculation });
  const target = await openWorkbook(ledger("1900"));
  try {
    const { data, text, displayed } = copyGridClipboard([range("A1:B1")], source, 100);
    expect(text).toBe("2024-02-29 12:00\t2024-03-01");
    expect(writeClipboardTable(displayed, "local")).toContain("2024-03-01");
    for (const mode of ["paste-values", "paste-number-formats"] as const) {
      const commands = planGridClipboardPaste(mode, data, text, target, range("B2"));
      expect(commands[0]?.params).toMatchObject({ cells: [[{ kind: "value", value: day + epoch + 0.5 },
        { kind: "value", value: day + epoch + 1.5 }]] });
      if (mode === "paste-number-formats") expect(commands[0]?.params).toHaveProperty("formats");
      else expect(commands[0]?.params).not.toHaveProperty("formats");
    }
    const legacy = JSON.parse(data);
    delete legacy.dateSystem;
    expect(planGridClipboardPaste("paste", JSON.stringify(legacy), text, target, range("A1"))[0]?.params)
      .toMatchObject({ cells: [[{ value: day + 0.5 }, { formula: "=A1+1" }]] });
  } finally { await source.close(); await target.close(); }
});

it("rejects the whole transfer if a date predates the target calendar but allows copying just the format", async () => {
  const source = await openWorkbook(ledger("1900", [[42, "0"], [60, date], [epoch - 0.25, date]]));
  const target = await openWorkbook(ledger("1904", [[100, "0"]]));
  try {
    const before = target.snapshot();
    for (const address of ["A1:B1", "C1"]) {
      const { data, text } = copyGridClipboard([range(address)], source, 100);
      for (const action of ["paste", "paste-values", "paste-number-formats"] as const) {
        expect(() => planGridClipboardPaste(action, data, text, target, range("A1"))).toThrow(/日期范围/);
      }
      expect(planGridClipboardPaste("paste-formats", data, text, target, range("A1"))[0]?.params).not.toHaveProperty("cells");
      expect(planGridClipboardPaste("paste", data, text, source, range("D1"))).toHaveLength(1);
    }
    expect(target.snapshot()).toEqual(before);
    expect(target.history()).toEqual({ undo: false, redo: false });
  } finally { await source.close(); await target.close(); }
});
