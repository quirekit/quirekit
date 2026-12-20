import { expect, it } from "vitest";
import { parseWorkbookRange, workbookRangesOverlap } from "../model/range";
import type { WorkbookRange, WorkbookSnapshot } from "../model/types";
import { openWorkbook } from "../session/session";
import type { WorkbookSession } from "../session/types";

const seed: WorkbookSnapshot = { version: 1, id: "ledger", revision: 0, name: "核对", sheets: [
  { id: "orders", name: "订单", cells: [
    { row: 1, column: 0, input: { kind: "value", value: "0007" } },
    { row: 2, column: 0, input: { kind: "value", value: "0008" } }
  ] },
  { id: "report", name: "报表", cells: [] }
] };

/** @param range - A1 selection. @param sheet - Worksheet identifier. @returns Exact test range. */
function area(range: string, sheet = "orders") {
  return parseWorkbookRange(sheet, range);
}

/** @param workbook - Test session. @param name - Registered command. @param target - Checked selection.
 * @param params - Command arguments. @returns Committed changes. */
function edit(workbook: WorkbookSession, name: string, target: WorkbookRange, params: Record<string, unknown>) {
  const baseRevision = workbook.revision;
  return workbook.commit(workbook.prepare({ operationId: name + "-" + baseRevision, baseRevision, commands: [{ name, target, params }] }).id);
}

it("moves fully selected discussions together through an overlapping cut and preserves partially selected regions", async () => {
  const workbook = await openWorkbook(seed);
  try {
    for (const range of ["A2", "A3", "A2:B3", "B2:C3"]) await edit(workbook, "addCellComment", area(range), { text: range });
    const before = workbook.commentThreads();
    const result = await edit(workbook, "moveCells", area("A3:B4"), { sourceSheetId: "orders", source: "A2:B3" });
    expect(result.commentChanges).toHaveLength(3);
    expect(workbook.commentThreads()).toEqual([
      { ...before[0], cell: { sheetId: "orders", row: 2, column: 0 } },
      { ...before[1], cell: { sheetId: "orders", row: 3, column: 0 } },
      { ...before[2], range: area("A3:B4"), cell: { sheetId: "orders", row: 2, column: 1 } },
      before[3]
    ]);
    const after = workbook.commentThreads();
    await workbook.undo("undo-cut");
    expect(workbook.commentThreads()).toEqual(before);
    await workbook.redo("redo-cut");
    expect(workbook.commentThreads()).toEqual(after);
  } finally { await workbook.close(); }
});

it("transfers a resolved thread on empty cells across sheets without rewriting authors, replies or other markers", async () => {
  let actor = { id: "author", name: "制表人" };
  const workbook = await openWorkbook(seed, { commentActor: () => actor });
  try {
    const region = area("D3:E4");
    await edit(workbook, "addCellComment", region, { text: "需要补全" });
    const threadId = workbook.commentThreads()[0]!.id;
    actor = { id: "reviewer", name: "复核人" };
    await edit(workbook, "replyToCellComment", region, { threadId, text: "已核对" });
    await edit(workbook, "setCellCommentResolved", region, { threadId, resolved: true });
    await edit(workbook, "addCellComment", area("A1", "report"), { text: "说明" });
    const [thread, existing] = workbook.commentThreads();
    const target = area("A1:B2", "report");
    const receipt = await edit(workbook, "moveCells", target, { sourceSheetId: "orders", source: "D3:E4" });
    expect(receipt.changedCells).toBe(0);
    expect(workbook.commentThreadsIn(region)).toEqual([]);
    expect(workbook.commentThreads()).toEqual([
      { ...thread, cell: { sheetId: "report", row: 0, column: 1 }, range: target }, existing
    ]);
    await workbook.undo("undo-only-comment");
    expect(workbook.commentThreads()).toEqual([thread, existing]);
  } finally { await workbook.close(); }
});

it("rechecks permission on the whole displaced destination discussion before commit and undo", async () => {
  const protectedCell = area("B1", "report");
  let protect = false;
  const workbook = await openWorkbook(seed, {
    authorizeWrite: scopes => !protect || !scopes.some(range => workbookRangesOverlap(range, protectedCell))
  });
  try {
    await edit(workbook, "addCellComment", area("A2"), { text: "订单" });
    await edit(workbook, "addCellComment", area("A1:B1", "report"), { text: "报表" });
    const before = workbook.snapshot();
    const target = area("A1", "report");
    const params = { sourceSheetId: "orders", source: "A2" };
    const prepared = workbook.prepare({ operationId: "move", baseRevision: workbook.revision, commands: [{ name: "moveCells", target, params }] });
    protect = true;
    await expect(workbook.commit(prepared.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.snapshot()).toEqual(before);
    protect = false;
    await edit(workbook, "moveCells", target, params);
    expect(workbook.cellCommentAt({ sheetId: "report", row: 0, column: 1 })).toEqual({
      ...before.commentThreads![1], cell: { sheetId: "report", row: 0, column: 1 }
    });
    protect = true;
    await expect(workbook.undo("blocked")).rejects.toMatchObject({ code: "permission-denied" });
    protect = false;
    await workbook.undo("allowed");
    expect(workbook.commentThreads()).toEqual(before.commentThreads);
  } finally { await workbook.close(); }
});

it.each([["A2", "C2"], ["A2:B3", "C2:D3"]])("rejects a cut from %s into another discussion on %s atomically", async (source, dest) => {
  const workbook = await openWorkbook(seed);
  try {
    await edit(workbook, "addCellComment", area(source), { text: "源评论" });
    await edit(workbook, "addCellComment", area(dest), { text: "目标评论" });
    const before = workbook.snapshot();
    expect(() => edit(workbook, "moveCells", area(dest), { sourceSheetId: "orders", source })).toThrow(/目标.*评论/u);
    expect(workbook.snapshot()).toEqual(before);
  } finally { await workbook.close(); }
});

it("reserves all incoming single-cell anchors before placing regions and refuses a full destination", async () => {
  const workbook = await openWorkbook(seed);
  try {
    for (const range of ["A2:C2", "B2", "A5", "C5"]) await edit(workbook, "addCellComment", area(range), { text: range });
    const before = workbook.snapshot();
    const params = { sourceSheetId: "orders", source: "A2:C2" };
    expect(() => edit(workbook, "moveCells", area("A5:C5"), params)).toThrow(/目标.*评论/u);
    expect(workbook.snapshot()).toEqual(before);
    await workbook.undo("free-C5");
    await edit(workbook, "moveCells", area("A5:C5"), params);
    const anchors = [0, 1, 2].map(column => workbook.cellCommentAt({ sheetId: "orders", row: 4, column }));
    expect(anchors.map(thread => thread?.messages[0].text)).toEqual(["A5", "B2", "A2:C2"]);
    expect(anchors[2]?.range).toEqual(area("A5:C5"));
  } finally { await workbook.close(); }
});
