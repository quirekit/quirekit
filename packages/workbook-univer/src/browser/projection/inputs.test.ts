import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it, vi } from "vitest";
import { prepareWorkbookGridInputs, takeGridInputs } from "./inputs";

const ledger: WorkbookSnapshot = { version: 1, revision: 0, id: "local", name: "Ledger", sheets: [
  { id: "first", name: "Data", cells: Array.from({ length: 19200 }, (_, i) => ({
    row: Math.floor(i / 10), column: i % 10, input: { kind: "value", value: i }
  })) },
  { id: "second", name: "Hidden", visibility: "hidden", cells: [
    { row: 4, column: 8, input: { kind: "formula", formula: "=1+2" } },
    { row: 5, column: 0, input: { kind: "value", value: "text" } }
  ] }
] };

it("consumes exactly one scheduled projection on its own session and regenerates it on remount", async () => {
  const core = await openWorkbook(ledger);
  const book = { ...core, get revision() { return core.revision; }, readPresentation: vi.fn(core.readPresentation!) };
  const other = await openWorkbook(ledger);
  try {
    const visits = book.readPresentation;
    const batches: number[] = [];
    await prepareWorkbookGridInputs(book, async count => { batches.push(count); });
    expect(batches).toEqual([16384, 19200, 19202]);
    const ordinary = takeGridInputs(other);
    const prepared = takeGridInputs(book);
    expect(visits).toHaveBeenCalledTimes(1);
    expect(prepared.sheets).toEqual(ordinary.sheets);
    expect(prepared.sheets.get("second")!.cellData[4]![8]).toMatchObject({ f: "=1+2" });
    expect(takeGridInputs(book).sheets).not.toBe(prepared.sheets);
    expect(visits).toHaveBeenCalledTimes(2);
  } finally { await book.close(); await other.close(); }
});

it("discards partial and superseded matrices before the next mount", async () => {
  const core = await openWorkbook(ledger);
  const book = { ...core, get revision() { return core.revision; }, readPresentation: vi.fn(core.readPresentation!) };
  try {
    const reads = book.readPresentation;
    await expect(prepareWorkbookGridInputs(book, async () => { throw new Error("cancel"); })).rejects.toThrow("cancel");
    expect(takeGridInputs(book).sheets.get("second")!.cellData[5]![0]?.v).toBe("text");
    expect(reads).toHaveBeenCalledTimes(2);
    await prepareWorkbookGridInputs(book, async () => {});
    await book.commit(book.prepare({ operationId: "remove", baseRevision: 0, commands: [
      { name: "clearCells", target: parseWorkbookRange("first", "B2"), params: {} }
    ] }).id);
    expect(takeGridInputs(book).sheets.get("first")!.cellData[1]![1]).toBeUndefined();
    expect(reads).toHaveBeenCalledTimes(4);
  } finally { await book.close(); }
});
