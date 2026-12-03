import { openWorkbookJournal, parseWorkbookRange, type WorkbookJournalEntry, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "../calculation";

const total = { sheetId: "totals", row: 0, column: 0 };
const item = { sheetId: "source", row: 0, column: 1 };
const volatile = { sheetId: "source", row: 0, column: 2 };
const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "manual", name: "计算模式", sheets: [
  { id: "totals", name: "汇总", cells: [{ row: 0, column: 0, input: { kind: "formula", formula: "='来源'!B1+1" } }] },
  { id: "source", name: "来源", cells: [
    { row: 0, column: 0, input: { kind: "value", value: 10 } },
    { row: 0, column: 1, input: { kind: "formula", formula: "=A1*2" } },
    { row: 0, column: 2, input: { kind: "formula", formula: "=RAND()" } }
  ] }
] };

/** @param mode - Workbook calculation policy. @returns Native command for the current workbook. */
function policy(mode: "manual" | "automatic") {
  return { name: "setWorkbookCalculationMode", target: "workbook" as const, params: { mode } };
}

/** @param value - Current source input. @returns Native range edit. */
function sourceValue(value: number) {
  return { name: "setCells", target: parseWorkbookRange("source", "A1"), params: { value } };
}

it("restores the original manual formula cache when a fill switches to formats", async () => {
  const log: WorkbookJournalEntry[] = [];
  const authority = await openWorkbookJournal(seed, { calculation: openUniverWorkbookCalculation,
    persist(entry) { log.push(entry); return undefined; } });
  const replica = await openWorkbookJournal(seed, { calculation: openUniverWorkbookCalculation });
  const book = authority.session;
  /** @param operationId - New logical edit. @param commands - Native commands to publish. @returns The accepted receipt. */
  const commit = (operationId: string, ...commands: Parameters<typeof book.prepare>[0]["commands"]) =>
    book.commit(book.prepare({ operationId, baseRevision: book.revision, commands }).id);
  const target = parseWorkbookRange("source", "B2");
  const cell = { sheetId: target.sheetId, row: 1, column: 1 };
  try {
    await commit("seed",
      { name: "setCells", target: parseWorkbookRange("source", "A2"), params: { value: 4 } },
      { name: "setCells", target, params: { formula: "=A2*3" } },
      { name: "setCellFormat", target: parseWorkbookRange("source", "B1"), params: { bold: true } });
    await commit("manual", policy("manual"));
    await commit("edit", { name: "setCells", target: parseWorkbookRange("source", "A2"), params: { value: 8 } });
    const before = book.snapshot();
    expect(book.readCell(cell).result).toEqual({ status: "value", value: 12 });
    const fill = await commit("drag", { name: "fillCells", target: parseWorkbookRange("source", "B1:B2"),
      params: { direction: "down", sourceLength: 1, mode: "copy", overwrite: true } });
    expect(book.readCell(cell)).toMatchObject({ input: { formula: "=A2*2" }, result: { status: "value", value: 16 } });
    await book.changeFillMode({ operationId: "only-formats", previousOperationId: fill.operationId, baseRevision: fill.revision, mode: "formats" });
    expect(book.readCell(cell)).toMatchObject({ input: { formula: "=A2*3" }, result: { status: "value", value: 12 } });
    expect(book.readFormat(cell)).toMatchObject({ bold: true });
    expect(book.snapshot()).toMatchObject({ formulaResults: before.formulaResults, formulaPendingRevision: before.formulaPendingRevision });
    await book.undo("undo-fill");
    expect(book.snapshot()).toEqual({ ...before, revision: book.revision });
    for (const entry of log) await replica.replay(entry);
    expect(replica.session.snapshot()).toEqual(book.snapshot());
  } finally { await Promise.all([authority.session.close(), replica.session.close()]); }
});

it("defers calculation across editing, scoped calculation, replay and history, then resumes automatic results", async () => {
  const log: WorkbookJournalEntry[] = [];
  let opens = 0;
  const authority = await openWorkbookJournal(seed, {
    /** @param snapshot - Checkpoint to open. @param appearance - Current layout. @returns Native calculator. */
    calculation(snapshot, appearance) { opens++; return openUniverWorkbookCalculation(snapshot, appearance); },
    /** @param entry - Confirmed revision. */
    persist(entry) { log.push(entry); return undefined; }
  });
  const replica = await openWorkbookJournal(seed, { calculation: openUniverWorkbookCalculation });
  const book = authority.session;
  /** @param operationId - Unique task. @param commands - Ordered workbook commands. @returns Published result. */
  const commit = (operationId: string, ...commands: Parameters<typeof book.prepare>[0]["commands"]) =>
    book.commit(book.prepare({ operationId, baseRevision: book.revision, commands }).id);
  try {
    const before = book.readCell(volatile).result;
    const stage = authority.beginStagedEdit({ operationId: "manual", baseRevision: 0 });
    await stage.append([policy("manual"), sourceValue(12)]);
    expect(stage.inspect(view => view.directory())).toMatchObject({ calculationSettings: { mode: "manual" }, calculationPending: true });
    expect(stage.inspect(view => view.readCell(volatile).result)).toEqual(before);
    expect(book.readCell(item).result).toEqual({ status: "value", value: 20 });
    await book.commit(stage.prepare().candidate.id);
    await replica.replay(log[0]!);
    expect(replica.session.snapshot()).toEqual(book.snapshot());
    expect(book.readCell(item).result).toEqual({ status: "value", value: 20 });
    expect(book.readCell(volatile).result).toEqual(before);

    const opened = opens;
    await commit("enter-value", sourceValue(30));
    expect(opens).toBe(opened);
    expect(book.calculationPending()).toBe(true);
    expect(book.readCell(volatile).result).toEqual(before);

    const newFormula = { sheetId: "source", row: 0, column: 3 };
    await commit("enter-formula", { name: "setCells", target: parseWorkbookRange("source", "D1"), params: { formula: "=B1+3" } });
    expect(book.readCell(newFormula).result).toEqual({ status: "value", value: 23 });
    expect(book.readCell(item).result).toEqual({ status: "value", value: 20 });
    expect(book.readCell(volatile).result).toEqual(before);
    await commit("calculate-source", { name: "recalculate", target: "workbook", params: { sheetId: "source" } });
    expect(book.readCell(item).result).toEqual({ status: "value", value: 60 });
    expect(book.readCell(newFormula).result).toEqual({ status: "value", value: 63 });
    expect(book.readCell(total).result).toEqual({ status: "value", value: 21 });
    expect(book.calculationPending()).toBe(true);

    const stale = book.snapshot();
    await commit("calculate-all", { name: "recalculate", target: "workbook", params: {} });
    expect(book.readCell(total).result).toEqual({ status: "value", value: 61 });
    expect(book.readCell(newFormula).result).toEqual({ status: "value", value: 63 });
    expect(book.calculationPending()).toBe(false);
    for (const entry of log.slice(1)) await replica.replay(entry);
    expect(replica.session.snapshot()).toEqual(book.snapshot());
    await book.undo("undo-full-recalculation");
    expect(book.snapshot()).toMatchObject({ formulaResults: stale.formulaResults, formulaPendingRevision: stale.formulaPendingRevision });
    expect(book.calculationPending()).toBe(true);
    await commit("automatic", policy("automatic"), sourceValue(40));
    expect(book.calculationSettings().mode ?? "automatic").toBe("automatic");
    expect(book.readCell(total).result).toEqual({ status: "value", value: 81 });
    expect(book.calculationPending()).toBe(false);
    for (const entry of log.slice(5)) await replica.replay(entry);
    expect(replica.session.snapshot()).toEqual(book.snapshot());
    await book.undo("undo-automatic");
    expect(book.snapshot()).toMatchObject({ calculationSettings: { mode: "manual" }, formulaResults: stale.formulaResults,
      formulaPendingRevision: stale.formulaPendingRevision });
  } finally { await Promise.all([authority.session.close(), replica.session.close()]); }
}, 15_000);

it("checks whole-workbook grants and protects a newer pending scope from an earlier conditional undo", async () => {
  const log: WorkbookJournalEntry[] = [];
  let ownsBook = false;
  const journal = await openWorkbookJournal(seed, {
    calculation: openUniverWorkbookCalculation,
    /** @param scopes - Write rectangles requested by the transaction. @returns Whether the actor can write them. */
    authorizeWrite: scopes => ownsBook || scopes.every(scope => scope.sheetId === "source"),
    /** @param entry - Confirmed revision. */
    persist(entry) { log.push(entry); return undefined; }
  });
  const book = journal.session;
  try {
    expect(() => book.prepare({ operationId: "denied", baseRevision: 0, commands: [policy("manual")] }))
      .toThrow(expect.objectContaining({ code: "permission-denied" }));
    ownsBook = true;
    await book.commit(book.prepare({ operationId: "manual", baseRevision: 0, commands: [policy("manual")] }).id);
    await book.commit(book.prepare({ operationId: "first", baseRevision: 1, commands: [sourceValue(20)] }).id);
    await book.commit(book.prepare({ operationId: "later", baseRevision: 2, commands: [{
      name: "setCells", target: parseWorkbookRange("source", "A2"), params: { value: "另一笔输入" }
    }] }).id);
    await expect(journal.reviseHistory(log[1]!, "undo", "older-undo", 3)).rejects.toMatchObject({ code: "stale-revision" });
    await expect(journal.reviseHistory(log[0]!, "undo", "old-policy-undo", 3)).rejects.toMatchObject({ code: "stale-revision" });
    expect(book.calculationPending()).toBe(true);
    await book.undo("undo-later");
    await book.undo("undo-first");
    expect(book.calculationPending()).toBe(false);
    expect(book.readCell(item).result).toEqual({ status: "value", value: 20 });
  } finally { await book.close(); }
});

it("keeps relocated caches and computes a replacement formula once", async () => {
  const { session: book } = await openWorkbookJournal(seed, { calculation: openUniverWorkbookCalculation });
  try {
    const open = book.readCell(volatile).result;
    await book.commit(book.prepare({ operationId: "manual", baseRevision: 0, commands: [policy("manual")] }).id);
    await book.commit(book.prepare({ operationId: "move", baseRevision: 1, commands: [
      { name: "insertRows", target: parseWorkbookRange("source", "A1"), params: {} }
    ] }).id);
    expect(book.readCell({ ...item, row: 1 })).toMatchObject({
      input: { formula: "=A2*2" }, result: { status: "value", value: 20 }
    });
    expect(book.readCell({ ...volatile, row: 1 }).result).toEqual(open);
    expect(book.readCell(total)).toMatchObject({
      input: { formula: "='来源'!B2+1" }, result: { status: "value", value: 21 }
    });
    expect(book.calculationPending()).toBe(true);
    await book.commit(book.prepare({ operationId: "replace", baseRevision: 2, commands: [
      { name: "setCells", target: parseWorkbookRange("source", "B2"), params: { formula: "=A2*3" } }
    ] }).id);
    expect(book.readCell({ ...item, row: 1 }).result).toEqual({ status: "value", value: 30 });
    expect(book.readCell(total).result).toEqual({ status: "value", value: 21 });
    await book.undo("undo-replace");
    expect(book.readCell({ ...item, row: 1 }).result).toEqual({ status: "value", value: 20 });
    await book.undo("undo-move");
    expect(book.readCell(volatile).result).toEqual(open);
    expect(book.calculationPending()).toBe(false);
  } finally { await book.close(); }
});

it("sorts existing formula values with their rows in manual mode", async () => {
  const workbook = { ...seed, sheets: [seed.sheets[0]!, { ...seed.sheets[1]!, cells: [...seed.sheets[1]!.cells,
    { row: 1, column: 0, input: { kind: "value" as const, value: -5 } }
  ] }] };
  const { session: book } = await openWorkbookJournal(workbook, { calculation: openUniverWorkbookCalculation });
  try {
    const original = book.readCell(volatile).result;
    await book.commit(book.prepare({ operationId: "manual", baseRevision: 0, commands: [policy("manual")] }).id);
    await book.commit(book.prepare({ operationId: "sort", baseRevision: 1, commands: [{
      name: "sortRows", target: parseWorkbookRange("source", "A1:C2"), params: { keys: [{ column: "A", direction: "asc" }], header: false }
    }] }).id);
    expect(book.readCell({ ...volatile, row: 1 }).result).toEqual(original);
    expect(book.readCell({ ...item, row: 1 })).toMatchObject({ input: { formula: "=A2*2" }, result: { status: "value", value: 20 } });
    expect(book.calculationPending()).toBe(true);
  } finally { await book.close(); }
});

it("restores the automatic mode's exact caches when undoing a transition to manual", async () => {
  const cached: WorkbookSnapshot["formulaResults"] = [
    { ...total, result: { status: "value", value: 82 } },
    { ...item, result: { status: "value", value: 81 } },
    { ...volatile, result: { status: "value", value: 0.1 } }
  ];
  const { session: book } = await openWorkbookJournal({ ...seed, formulaResults: cached }, { calculation: openUniverWorkbookCalculation });
  try {
    await book.commit(book.prepare({ operationId: "manual", baseRevision: 0, commands: [policy("manual")] }).id);
    expect(book.snapshot().formulaResults).toEqual(cached);
    await book.undo("undo-manual");
    expect(book.snapshot().formulaResults).toEqual(cached);
    expect(book.calculationSettings().mode ?? "automatic").toBe("automatic");
    await book.redo("redo-manual");
    expect(book.snapshot().formulaResults).toEqual(cached);
  } finally { await book.close(); }
});
