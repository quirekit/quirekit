import { describe, expect, it } from "vitest";
import { parseWorkbookRange, workbookRangesOverlap } from "../model/range";
import type { WorkbookSnapshot } from "../model/types";
import { openWorkbook } from "./session";
import type { WorkbookSession } from "./types";

const seed: WorkbookSnapshot = { version: 1, id: "discussion", revision: 0, name: "校对", sheets: [
  { id: "orders", name: "订单", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "客户" } },
    { row: 1, column: 0, input: { kind: "value", value: "B 客户" } },
    { row: 2, column: 0, input: { kind: "value", value: "A 客户" } }
  ] }
] };
const target = parseWorkbookRange("orders", "A2");

/** @param workbook - Authored session. @param name - Command name. @param params - Schema input.
 * @param range - Explicit target. @returns The accepted receipt. */
function edit(workbook: WorkbookSession, name: string, params: Readonly<Record<string, unknown>>, range = target) {
  const baseRevision = workbook.revision;
  const candidate = workbook.prepare({ operationId: name + "-" + baseRevision, baseRevision, commands: [{ name, target: range, params }] });
  return workbook.commit(candidate.id);
}

describe("cell discussion history", () => {
  it("uses the current author, authorizes reply and moderation, and publishes independent metadata", async () => {
    let actor = { id: "owner", name: "制表人", moderate: true };
    let writable = true;
    const workbook = await openWorkbook(seed, { commentActor: () => actor, authorizeWrite: () => writable });
    try {
      const first = await edit(workbook, "addCellComment", { text: "金额请复核" });
      expect(first).toMatchObject({ changedCells: 0, revision: 1 });
      const thread = workbook.cellCommentAt({ sheetId: "orders", row: 1, column: 0 })!;
      expect(thread.messages[0]).toMatchObject({ author: { id: "owner", name: "制表人" }, text: "金额请复核" });
      actor = { id: "reviewer", name: "审核人", moderate: false };
      await edit(workbook, "replyToCellComment", { threadId: thread.id, text: "已收到" });
      expect(workbook.commentThreads()[0]?.messages[1]?.author).toMatchObject({ id: "reviewer", name: "审核人" });
      expect(() => edit(workbook, "editCellComment", { threadId: thread.id, messageId: thread.id, text: "冒名修改" })).toThrow(/本人/u);
      expect(() => edit(workbook, "replyToCellComment", { threadId: thread.id, text: "冒名", author: "制表人" })).toThrow(/schema/u);

      const resolve = workbook.prepare({ operationId: "resolve", baseRevision: 2,
        commands: [{ name: "setCellCommentResolved", target, params: { threadId: thread.id, resolved: true } }] });
      writable = false;
      await expect(workbook.commit(resolve.id)).rejects.toMatchObject({ code: "permission-denied" });
      writable = true;
      await edit(workbook, "setCellCommentResolved", { threadId: thread.id, resolved: true });
      expect(workbook.snapshot().commentThreads?.[0]?.resolved).toBe(true);
      await workbook.undo("undo-resolve");
      expect(workbook.commentThreads()[0]?.resolved).toBe(false);
    } finally { await workbook.close(); }
  });

  it("moves comments with their rows through sorting, insertion and undo", async () => {
    const workbook = await openWorkbook(seed);
    try {
      await edit(workbook, "addCellComment", { text: "B 客户待复核" });
      const id = workbook.commentThreads()[0]?.id;
      await edit(workbook, "sortRows", { keys: [{ column: "A", direction: "asc" }], header: true }, parseWorkbookRange("orders", "A1:A3"));
      expect(workbook.cellCommentAt({ sheetId: "orders", row: 2, column: 0 })?.id).toBe(id);
      await edit(workbook, "insertRows", { position: "before" }, target);
      expect(workbook.commentThreads()[0]?.cell.row).toBe(3);
      await workbook.undo("undo-insert");
      expect(workbook.commentThreads()[0]?.cell.row).toBe(2);
      await edit(workbook, "clearCells", {}, parseWorkbookRange("orders", "A3"));
      expect(workbook.commentThreads()[0]?.id).toBe(id);
    } finally { await workbook.close(); }
  });

  it("keeps one thread for a rectangle even when a cell inside has its own comment", async () => {
    const area = parseWorkbookRange("orders", "A2:B4");
    const inside = parseWorkbookRange("orders", "B3");
    const protectedCell = parseWorkbookRange("orders", "B4");
    let protect = false;
    const workbook = await openWorkbook(seed, { authorizeWrite: ranges => !protect || !ranges.some(range => workbookRangesOverlap(range, protectedCell)) });
    try {
      await edit(workbook, "addCellComment", { text: "一个订单" });
      const proposal = await edit(workbook, "addCellComment", { text: "整批订单都需复核" }, area);
      const region = proposal.commentChanges![0]!.after!;
      expect(region).toMatchObject({ range: area, cell: { sheetId: "orders", row: 1, column: 1 } });
      expect(workbook.commentThreadsIn(inside).map(thread => thread.id)).toEqual([region.id]);
      expect(workbook.commentThreadsIn(target)).toHaveLength(2);
      expect(workbook.commentThreadsIn(parseWorkbookRange("orders", "C4"))).toEqual([]);
      expect(() => edit(workbook, "addCellComment", { text: "重复线程" }, area)).toThrow(/已有评论/u);
      protect = true;
      expect(() => edit(workbook, "replyToCellComment", { threadId: region.id, text: "受保护的评论" }, inside)).toThrow(/permission|protected|权限/iu);
      protect = false;
      await edit(workbook, "replyToCellComment", { threadId: region.id, text: "整批已复核" }, inside);
      expect(workbook.commentThreadsIn(inside)[0]?.messages).toHaveLength(2);
      await workbook.undo("region-reply-undo");
      expect(workbook.commentThreadsIn(inside)[0]?.messages).toHaveLength(1);

      await edit(workbook, "sortRows", { keys: [{ column: "A", direction: "asc" }], header: true }, parseWorkbookRange("orders", "A1:B3"));
      expect(workbook.commentThreadsIn(parseWorkbookRange("orders", "A3"))).toHaveLength(2);
      expect(workbook.commentThreadsIn(inside)[0]).toMatchObject({ id: region.id, range: area });
      await workbook.undo("region-sort-undo");

      await edit(workbook, "deleteRows", {}, target);
      const shrunk = parseWorkbookRange("orders", "A2:B3");
      expect(workbook.commentThreadsIn(shrunk)).toEqual([expect.objectContaining({ id: region.id, range: shrunk })]);
      await workbook.undo("region-row-undo");
      expect(workbook.commentThreadsIn(area)).toHaveLength(2);
      expect(workbook.commentThreads().find(thread => thread.id === region.id)).toEqual(region);
    } finally { await workbook.close(); }
  });

  it("moves a full discussion range and preserves the identity after a deletion is undone", async () => {
    const workbook = await openWorkbook(seed);
    try {
      const region = parseWorkbookRange("orders", "A2:B3");
      const shifted = parseWorkbookRange("orders", "B2:C3");
      const original = (await edit(workbook, "addCellComment", { text: "复核两行" }, region)).commentChanges![0]!.after;
      await edit(workbook, "insertCells", { direction: "right" }, parseWorkbookRange("orders", "A2:A3"));
      expect(workbook.commentThreadsIn(parseWorkbookRange("orders", "C3"))[0]).toMatchObject({ id: original?.id, range: shifted });
      await edit(workbook, "deleteCells", { direction: "left" }, shifted);
      expect(workbook.commentThreads()).toEqual([]);
      await workbook.undo("restore-deleted-discussion");
      expect(workbook.commentThreads()[0]).toMatchObject({ id: original?.id, range: shifted });
      await workbook.undo("restore-discussion-location");
      expect(workbook.commentThreads()[0]).toEqual(original);
    } finally { await workbook.close(); }
  });
});
