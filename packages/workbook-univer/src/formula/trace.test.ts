import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "../index";

const seed: WorkbookSnapshot = { version: 1, id: "formula-trace", revision: 0, name: "Trace", sheets: [
  { id: "orders", name: "Orders", cells: [
    { row: 0, column: 0, input: { kind: "value", value: 5 } },
    { row: 0, column: 1, input: { kind: "formula", formula: "=A1*2" } },
    { row: 0, column: 2, input: { kind: "formula", formula: "=INDIRECT(\"A1\")" } },
    { row: 0, column: 3, input: { kind: "formula", formula: "=SUM(A:A)" } },
    { row: 0, column: 4, input: { kind: "formula", formula: "=B1/0" } },
    { row: 0, column: 5, input: { kind: "formula", formula: "=G1" } },
    { row: 0, column: 6, input: { kind: "formula", formula: "=F1" } }
  ] },
  { id: "summary", name: "Summary", cells: [
    { row: 0, column: 0, input: { kind: "formula", formula: "=SUM(Orders!$A$1:$B$2)+Orders!A1+Orders!A1" } },
    { row: 1, column: 0, input: { kind: "formula", formula: "=A1+1" } }
  ] }
] };

it("reads direct, deduplicated dependencies as rectangles and pages across worksheets without writing", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation, isEditable: () => false });
  const entry = parseWorkbookRange("orders", "A1:A2");
  try {
    await expect(workbook.traceFormula(parseWorkbookRange("summary", "A1"), { direction: "precedents" }))
      .resolves.toMatchObject({ revision: 0, count: 2,
        ranges: [parseWorkbookRange("orders", "A1"), parseWorkbookRange("orders", "A1:B2")], nextOffset: null });
    await expect(workbook.traceFormula(parseWorkbookRange("orders", "D1"), { direction: "precedents" }))
      .resolves.toMatchObject({ ranges: [parseWorkbookRange("orders", "A1:A1048576")] });
    await expect(workbook.traceFormula(parseWorkbookRange("orders", "E1"), { direction: "precedents" }))
      .resolves.toMatchObject({ ranges: [parseWorkbookRange("orders", "B1")] });
    await expect(workbook.traceFormula(parseWorkbookRange("orders", "C1"), { direction: "precedents" }))
      .resolves.toMatchObject({ count: 0, ranges: [] });
    await expect(workbook.traceFormula(parseWorkbookRange("orders", "G1"), { direction: "precedents" }))
      .resolves.toMatchObject({ ranges: [parseWorkbookRange("orders", "F1")] });
    await expect(workbook.traceFormula(entry, { direction: "dependents", limit: 2 }))
      .resolves.toMatchObject({ revision: 0, count: 3,
        ranges: [parseWorkbookRange("orders", "B1"), parseWorkbookRange("orders", "D1")], nextOffset: 2 });
    await expect(workbook.traceFormula(entry, { direction: "dependents", offset: 2, limit: 2, revision: 0 }))
      .resolves.toMatchObject({ revision: 0, count: 3, ranges: [parseWorkbookRange("summary", "A1")], nextOffset: null });
    await expect(workbook.traceFormula(entry, { direction: "precedents" })).rejects.toMatchObject({ code: "invalid-input" });
    expect(workbook.revision).toBe(0);
    expect(workbook.history()).toEqual({ undo: false, redo: false });
  } finally { await workbook.close(); }
});

it("reads draft formulas in isolation and rejects queries for superseded revisions", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const target = parseWorkbookRange("orders", "B1");
  try {
    const draft = workbook.beginStagedEdit!({ operationId: "change-reference", baseRevision: 0 });
    await draft.append([{ name: "setCells", target, params: { cells: [[{ kind: "formula", formula: "=A2*2" }]] } }]);
    await expect(draft.inspect(view => view.traceFormula(target, { direction: "precedents" })))
      .resolves.toMatchObject({ ranges: [parseWorkbookRange("orders", "A2")] });
    await expect(workbook.traceFormula(target, { direction: "precedents" }))
      .resolves.toMatchObject({ revision: 0, ranges: [parseWorkbookRange("orders", "A1")] });
    const commit = workbook.commit(draft.prepare().candidate.id);
    const stale = expect(workbook.traceFormula(target, { direction: "precedents", revision: 0 }))
      .rejects.toMatchObject({ code: "stale-revision" });
    await commit;
    await stale;
    await expect(workbook.traceFormula(target, { direction: "precedents" }))
      .resolves.toMatchObject({ revision: 1, ranges: [parseWorkbookRange("orders", "A2")] });
    await workbook.undo("undo-reference");
    await expect(workbook.traceFormula(target, { direction: "precedents" }))
      .resolves.toMatchObject({ revision: 2, ranges: [parseWorkbookRange("orders", "A1")] });
  } finally { await workbook.close(); }
});
