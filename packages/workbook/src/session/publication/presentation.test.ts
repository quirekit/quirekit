import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "../../index";

const seed: WorkbookSnapshot = { id: "grid", version: 1, revision: 0, name: "Ledger", sheets: [
  { id: "first", name: "明细", cells: Array.from({ length: 32771 }, (_, i) => ({
    row: Math.floor(i / 10), column: i % 10, input: { kind: "value", value: i }
  })) },
  { id: "other", name: "计算", visibility: "hidden", cells: [
    { row: 3, column: 1, input: { kind: "formula", formula: "=1+2" } }
  ] }
] };

it("visits packed rows in order and exposes the same published formula results on hidden sheets", async () => {
  const book = await openWorkbook(seed);
  try {
    const read = book.readPresentation!();
    const pauses: number[] = [];
    let seen = 0;
    await read.visitInputsInBatches!("first", (row, column, input) => {
      if (row * 10 + column !== seen || input.kind !== "value" || input.value !== seen++) throw new Error("Incorrect grid input.");
    }, async () => { pauses.push(seen); });
    expect(seen).toBe(32771);
    expect(pauses).toEqual([16384, 32768]);
    const results: unknown[] = [];
    await read.visitInputsInBatches!("other", (...args) => results.push(args), async () => { throw new Error("Unexpected pause."); });
    expect(results).toEqual([[3, 1, { kind: "formula", formula: "=1+2" }, book.readCell({ sheetId: "other", row: 3, column: 1 }).result]]);
  } finally { await book.close(); }
});

it.each(["closed", "stale-revision", "cancelled"])("stops before the next batch if the display read is %s", async code => {
  const book = await openWorkbook(seed);
  try {
    let seen = 0;
    const task = book.readPresentation!().visitInputsInBatches!("first", () => { seen++; }, async () => {
      if (code === "closed") return book.close();
      if (code === "cancelled") throw Object.assign(new Error("Cancelled"), { code });
      await book.commit(book.prepare({ baseRevision: 0, operationId: "clear", commands: [
        { name: "clearCells", target: parseWorkbookRange("first", "B2"), params: {} }
      ] }).id);
    });
    await expect(task).rejects.toMatchObject({ code });
    expect(seen).toBe(16384);
  } finally { await book.close(); }
});
