import { expect, it, vi } from "vitest";
import { parseWorkbookRange } from "../model/range";
import type { WorkbookSnapshot } from "../model/types";
import { openWorkbook } from "./session";

const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "drafts", name: "账簿",
  sheets: [{ id: "orders", name: "订单", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "原文" } }
  ] }] };
const target = parseWorkbookRange("orders", "A1");

/** @param value - Text written to the source cell. @returns A native cell command. */
function setText(value: string) {
  return { name: "setCells", target, params: { cells: [[{ kind: "value", value }]] } };
}

it("retains one worksheet identity across steps and publishes one revision that can be undone", async () => {
  const workbook = await openWorkbook(seed);
  const changes = vi.fn();
  workbook.subscribe(changes);
  try {
    const draft = workbook.beginStagedEdit!({ operationId: "prepare-report", baseRevision: 0 });
    await draft.append([{ name: "addWorksheet", target, params: { name: "结果" } }]);
    const id = draft.inspect(view => view.directory().sheets[1]!.id);
    await draft.append([{ ...setText("结果内容"), target: parseWorkbookRange(id, "A1") }]);
    expect(draft.inspect(view => view.readCell({ sheetId: id, row: 0, column: 0 }).result)).toEqual({ status: "value", value: "结果内容" });
    expect(workbook.snapshot()).toEqual(seed);
    expect(workbook.history().undo).toBe(false);
    const candidate = draft.prepare().candidate;
    expect(candidate.worksheetChanges?.[0]?.sheetId).toBe(id);
    await expect(workbook.commit(candidate.id)).resolves.toMatchObject({ revision: 1, changedCells: 1 });
    expect(changes).toHaveBeenCalledTimes(1);
    expect(workbook.readCell({ sheetId: id, row: 0, column: 0 }).result).toEqual({ status: "value", value: "结果内容" });
    await workbook.undo("undo-report");
    expect(workbook.snapshot().sheets).toEqual(seed.sheets);
    expect(workbook.history().undo).toBe(false);
  } finally {
    await workbook.close();
  }
});

it("discards partial drafts after a failed step, an aborted task or changed authority", async () => {
  let writable = true;
  const workbook = await openWorkbook(seed, { isEditable: () => writable });
  try {
    const failed = workbook.beginStagedEdit!({ operationId: "failed", baseRevision: 0 });
    await failed.append([setText("暂存")]);
    await expect(failed.append([{ name: "unknown", target, params: {} }])).rejects.toMatchObject({ code: "command-unavailable" });
    expect(() => failed.prepare()).toThrow();

    const controller = new AbortController();
    const cancelled = workbook.beginStagedEdit!({ operationId: "cancelled", baseRevision: 0 }, { signal: controller.signal });
    await cancelled.append([setText("取消")]);
    controller.abort();
    expect(() => cancelled.inspect(view => view.directory())).toThrow();

    const protectedDraft = workbook.beginStagedEdit!({ operationId: "protected", baseRevision: 0 });
    await protectedDraft.append([setText("权限")]);
    writable = false;
    expect(() => protectedDraft.prepare()).toThrow(expect.objectContaining({ code: "permission-denied" }));
    writable = true;

    const stale = workbook.beginStagedEdit!({ operationId: "stale", baseRevision: 0 });
    await stale.append([setText("过期")]);
    expect(workbook.snapshot()).toEqual(seed);
    const direct = workbook.prepare({ operationId: "direct", baseRevision: 0, commands: [setText("真实编辑")] });
    await workbook.commit(direct.id);
    expect(() => stale.prepare()).toThrow(expect.objectContaining({ code: "stale-revision" }));
    expect(workbook.revision).toBe(1);
    expect(workbook.readCell({ sheetId: "orders", row: 0, column: 0 }).result).toEqual({ status: "value", value: "真实编辑" });
  } finally {
    await workbook.close();
  }
});
