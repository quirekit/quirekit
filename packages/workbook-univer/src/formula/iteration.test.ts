import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "../calculation";

const snapshot: WorkbookSnapshot = { version: 1, id: "iteration", revision: 0, name: "循环模型", sheets: [
  { id: "input", name: "假设", cells: [
    { row: 0, column: 0, input: { kind: "formula", formula: "=('结果'!A1+B1)/2" } },
    { row: 0, column: 1, input: { kind: "value", value: 4 } }
  ] },
  { id: "report", name: "结果", cells: [
    { row: 0, column: 0, input: { kind: "formula", formula: "='假设'!A1" } },
    { row: 0, column: 1, input: { kind: "formula", formula: "=A1+10" } }
  ] }
] };
const input = { sheetId: "input", row: 0, column: 0 };
const result = { sheetId: "report", row: 0, column: 1 };
const target = parseWorkbookRange("report", "A1");

it("applies workbook iteration to a cyclic cross-sheet formula, with working history and reopen", async () => {
  const workbook = await openWorkbook(snapshot, { calculation: openUniverWorkbookCalculation });
  expect(workbook.commands().some(({ name }) => name === "setWorkbookCalculation")).toBe(true);
  const before = workbook.readCell(result);
  try {
    const candidate = workbook.prepare({ operationId: "enable-iteration", baseRevision: 0, commands: [
      { name: "setWorkbookCalculation", target, params: { iterativeCalculation: true, maxIterations: 100, maxChange: 0.00001 } }
    ] });
    expect(candidate.calculationSettingsChange).toMatchObject({ before: { iterativeCalculation: false },
      after: { iterativeCalculation: true, maxIterations: 100, maxChange: 0.00001 } });
    expect(workbook.readCell(result)).toEqual(before);
    const trial = await workbook.inspectCandidate(candidate.id, view => view.readCell(result).result);
    expect(trial).toMatchObject({ status: "value", value: expect.closeTo(14, 4) });
    const receipt = await workbook.commit(candidate.id);
    expect(receipt.calculationSettingsChange).toEqual(candidate.calculationSettingsChange);
    expect(workbook.readCell(result).result).toEqual(trial);
    const checkpoint = workbook.snapshot();
    const reopened = await openWorkbook(checkpoint, { calculation: openUniverWorkbookCalculation });
    try {
      expect(reopened.calculationSettings()).toEqual(candidate.calculationSettingsChange?.after);
      expect(reopened.readCell(result).result).toEqual(trial);
    } finally { await reopened.close(); }
    await workbook.undo("undo-iteration");
    expect(workbook.readCell(result)).toEqual(before);
    expect(workbook.snapshot().calculationSettings).toBeUndefined();
    await workbook.redo("redo-iteration");
    expect(workbook.readCell(result).result).toEqual(trial);

    const short = workbook.prepare({ operationId: "short-limit", baseRevision: workbook.revision, commands: [
      { name: "setWorkbookCalculation", target, params: { maxIterations: 1 } }
    ] });
    await workbook.commit(short.id);
    expect(workbook.readCell(input).result).toMatchObject({ status: "value", value: 2 });
    expect(workbook.calculationSettings()).toMatchObject({ iterativeCalculation: true, maxIterations: 1, maxChange: 0.00001 });
    const changedInput = workbook.prepare({ operationId: "change-assumption", baseRevision: workbook.revision, commands: [
      { name: "setCells", target: parseWorkbookRange("input", "B1"), params: { value: 8 } }
    ] });
    await workbook.commit(changedInput.id);
    expect(workbook.readCell(input).result).toEqual({ status: "value", value: 4 });
    const restarted = await openWorkbook(workbook.snapshot(), { calculation: openUniverWorkbookCalculation });
    try { expect(restarted.readCell(input)).toEqual(workbook.readCell(input)); }
    finally { await restarted.close(); }
  } finally { await workbook.close(); }
});

it("checks the write grant of the entire workbook at preparation and again after calculation", async () => {
  let allowed = false;
  let openedCandidate = false;
  const workbook = await openWorkbook(snapshot, {
    async calculation(checkpoint, appearance) {
      const projection = await openUniverWorkbookCalculation(checkpoint, appearance);
      if (checkpoint.revision > 0) {
        openedCandidate = true;
        allowed = false;
      }
      return projection;
    },
    authorizeWrite: ranges => allowed || ranges.every(range => range.sheetId === "report")
  });
  const calls: readonly WorkbookCommandCall<"workbook">[] = [
    { name: "setWorkbookCalculation", target: "workbook", params: { iterativeCalculation: true } }
  ];
  try {
    expect(() => workbook.prepare({ operationId: "cannot-edit-all", baseRevision: 0, commands: calls }))
      .toThrow(expect.objectContaining({ code: "permission-denied" }));
    allowed = true;
    const candidate = workbook.prepare({ operationId: "lost-access", baseRevision: 0, commands: calls });
    expect(candidate.ranges).toEqual([]);
    await expect(workbook.commit(candidate.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(openedCandidate).toBe(true);
    expect(workbook.calculationSettings().iterativeCalculation).toBe(false);
    expect(workbook.revision).toBe(0);
    expect(workbook.history().undo).toBe(false);
  } finally { await workbook.close(); }
});
