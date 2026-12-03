import { expect, it } from "vitest";
import { openWorkbookJournal, parseWorkbookRange, type WorkbookJournalEntry, type WorkbookSnapshot } from "../../index";

const baseline: WorkbookSnapshot = { version: 1, id: "orders", name: "Orders", revision: 0, sheets: [
  { id: "orders", name: "Orders", cells: [] }
] };

it("records only authorized calculated transactions and rejects an invalid replay before modifying any cells", async () => {
  let allow = true;
  const saved: WorkbookJournalEntry[] = [];
  const authority = await openWorkbookJournal(baseline, {
    async calculation() {
      return { async apply() { allow = false; }, read: () => ({ status: "value", value: 12 }), translate: formula => formula, close() {} };
    },
    authorizeWrite: () => allow,
    persist(entry) { saved.push(entry); return undefined; }
  });
  const replica = await openWorkbookJournal(baseline, { isEditable: () => false });
  const { session } = authority;
  try {
    const target = parseWorkbookRange("orders", "A1:B1");
    const candidate = session.prepare({ operationId: "permission", baseRevision: 0, commands: [
      { name: "setCells", target, params: { cells: [[{ kind: "value", value: 1 }, { kind: "value", value: 2 }]] } }
    ] });
    await expect(session.commit(candidate.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(saved).toHaveLength(0);
    expect(session.snapshot()).toMatchObject({ revision: 0, sheets: [{ cells: [] }] });
    allow = true;
    const formatting = session.prepare({ operationId: "styling", baseRevision: 0, commands: [
      { name: "setCellFormat", target, params: { bold: true } }
    ] });
    await session.commit(formatting.id);
    const entry = saved[0]!;
    expect(entry).toMatchObject({ receipt: { revision: 1, baseRevision: 0, changedCells: 2 } });
    const remaining = entry.draft.changes.map((change, index) => index === 1 ? { ...change, before: { kind: "value" as const, value: 3 } } : change);
    await expect(replica.replay({ ...entry, draft: { ...entry.draft, changes: remaining } })).rejects.toMatchObject({ code: "stale-revision" });
    expect(replica.session.snapshot()).toMatchObject({ revision: 0, sheets: [{ cells: [] }] });
    await replica.replay(JSON.parse(JSON.stringify(entry)) as WorkbookJournalEntry);
    expect(replica.session.snapshot()).toEqual(session.snapshot());
    await expect(replica.replay(entry)).rejects.toMatchObject({ code: "stale-revision" });
  } finally { await Promise.all([session.close(), replica.session.close()]); }
});
