import { expect, it } from "vitest";
import { openWorkbookJournal, parseWorkbookRange, type WorkbookCommandCall, type WorkbookJournalEntry, type WorkbookSnapshot } from "../../index";

const baseline: WorkbookSnapshot = {
  version: 1, revision: 0, id: "orders", name: "Orders", sheets: [{ id: "orders", name: "Orders", cells: [] }]
};
const address = { sheetId: "orders", row: 0, column: 0 };
const target = parseWorkbookRange("orders", "A1");
const temporarySheet = "00000000-0000-4000-8000-000000000001";

it("installs the earlier directory, formats, dimensions and model state only after checking the whole-workbook grant", async () => {
  let allowed = true;
  let withdrawDuringCalculation = false;
  const entries: WorkbookJournalEntry[] = [];
  const authority = await openWorkbookJournal(baseline, {
    async calculation() {
      if (withdrawDuringCalculation) allowed = false;
      return { apply: async () => {}, read: () => ({ status: "unavailable" }), translate: formula => formula, close() {} };
    },
    authorizeWrite: () => allowed,
    persist(entry) { entries.push(entry); return undefined; }
  });
  const replica = await openWorkbookJournal(baseline, { isEditable: () => false });
  const { session } = authority;

  /** @param operationId - Unique command identity. @param commands - Batch at the current live workbook revision. */
  async function edit(operationId: string, commands: readonly WorkbookCommandCall[]): Promise<void> {
    const candidate = session.prepare({ operationId, commands, baseRevision: session.revision });
    await session.commit(candidate.id);
  }

  try {
    await edit("historical", [
      { name: "setCellFormat", target, params: { bold: true } },
      { name: "setWorksheetDimension", target, params: { axis: "column", size: 25 } }
    ]);
    const initial = session.snapshot();
    await edit("later", [
      { name: "renameWorksheet", target, params: { name: "Updated Orders" } },
      { name: "addWorksheet", target, params: { newSheetId: temporarySheet, name: "Temporary" } },
      { name: "setWorksheetDimension", target, params: { axis: "column", size: 40 } },
      { name: "setCellFormat", target, params: { bold: false } }
    ]);
    expect(session.history().undo).toBe(true);
    withdrawDuringCalculation = true;
    await expect(authority.restore(initial, "commit", "denied", 2)).rejects.toMatchObject({ code: "permission-denied" });
    expect(session.revision).toBe(2);
    expect(session.readFormat(address).bold).toBe(false);
    expect(entries).toHaveLength(2);
    expect(session.history().undo).toBe(true);

    allowed = true;
    withdrawDuringCalculation = false;
    await authority.restore(initial, "commit", "restore", 2);
    expect(session.revision).toBe(3);
    expect(session.readFormat(address).bold).toBe(true);
    expect(session.readAxisDimension("orders", "column", 0)).toMatchObject({ size: 25 });
    expect(session.worksheets().map(sheet => sheet.name)).toEqual(["Orders"]);
    expect(session.history().undo).toBe(false);
    expect(session.snapshot().retiredSheetIds).toEqual([temporarySheet]);
    for (const entry of entries) await replica.replay(entry);
    expect(replica.session.snapshot()).toEqual(session.snapshot());
    expect(replica.session.readFormat(address).bold).toBe(true);
    expect(() => session.prepare({ operationId: "reuse", baseRevision: 3,
      commands: [{ name: "addWorksheet", target, params: { newSheetId: temporarySheet } }] })).toThrow(/already been used/u);
  } finally { await Promise.all([session.close(), replica.session.close()]); }
});
