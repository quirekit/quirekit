import { expect, it } from "vitest";
import { parseWorkbookRange } from "../model/range";
import type { WorkbookSnapshot } from "../model/types";
import { openWorkbook } from "./session";
import type { WorkbookCandidateView } from "./types";

const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "inspection", name: "明细",
  sheets: [{ id: "sheet", name: "明细", cells: [] }] };
const address = { sheetId: "sheet", row: 0, column: 0 };
const target = parseWorkbookRange("sheet", "A1");

it("releases the isolated reader on revision changes and keeps the authoritative writer available", async () => {
  const workbook = await openWorkbook(seed);
  /** @param operationId - Independent candidate identity. @param value - Input to stage. @returns The prepared edit. */
  const prepare = (operationId: string, value: number) => workbook.prepare({ operationId, baseRevision: workbook.revision,
    commands: [{ name: "setCells", target, params: { cells: [[{ kind: "value", value }]] } }] });
  const candidate = prepare("hypothetical", 12);
  let read: WorkbookCandidateView | undefined;
  let notify!: () => void;
  let proceed!: () => void;
  const entered = new Promise<void>(resolve => { notify = resolve; });
  const resume = new Promise<void>(resolve => { proceed = resolve; });
  try {
    const evaluating = workbook.inspectCandidate(candidate.id, async view => {
      read = view;
      notify();
      expect(view.readCell(address).result).toEqual({ status: "value", value: 12 });
      await resume;
      return view.readCell(address);
    });
    await entered;
    await expect(workbook.inspectCandidate(candidate.id, () => null)).rejects.toMatchObject({ code: "resource-limit" });
    expect(workbook.readCell(address).input).toBeNull();
    await workbook.commit(prepare("actual", 20).id);
    proceed();
    await expect(evaluating).rejects.toMatchObject({ code: "stale-revision" });
    expect(() => read!.readCell(address)).toThrow("The candidate calculation view is closed.");
    expect(workbook.readCell(address).result).toEqual({ status: "value", value: 20 });
    const next = prepare("retry", 18);
    await expect(workbook.inspectCandidate(next.id, view => view.readCell(address).result)).resolves.toEqual({ status: "value", value: 18 });
  } finally { proceed(); await workbook.close(); }
});
