import { expect, it } from "vitest";
import { openWorkbook, openWorkbookJournal, parseWorkbookRange, type WorkbookCommandCall, type WorkbookJournalEntry,
  type WorkbookSession, type WorkbookSnapshot } from "../index";

const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "products", name: "Products",
  sheets: [{ id: "items", name: "Items", cells: [{ row: 0, column: 0, input: { kind: "value", value: "Name" } }] }] };
const png = {
  id: "photo", mimeType: "image/png",
  data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT4sAAAAASUVORK5CYII="
} as const;
const image = { kind: "image", assetId: png.id, alt: "Square" } as const;

/** @param address - A1 coordinates in the sample sheet. @param input - Value or image placed in the target.
 * @param imageAssets - Optional bundled local media. @returns One normal setCells invocation. */
function set(address: string, input: unknown, imageAssets?: unknown[]): WorkbookCommandCall {
  return { name: "setCells", target: parseWorkbookRange("items", address), params: { cells: [[input]], ...(imageAssets && { imageAssets }) } };
}

/** @param session - One live workbook. @param operationId - Logical edit identifier.
 * @param commands - Ordered operations. @returns One prepared canonical edit. */
function prepare(session: WorkbookSession, operationId: string, ...commands: WorkbookCommandCall[]) {
  return session.prepare({ operationId, baseRevision: session.revision, commands });
}

it("publishes one image asset with all its references and retains it across replay, clear and undo", async () => {
  const log: WorkbookJournalEntry[] = [];
  const authority = await openWorkbookJournal(seed, { persist(entry) { log.push(entry); return undefined; } });
  const replica = await openWorkbookJournal(seed, { isEditable: () => false });
  const { session } = authority;
  try {
    const pending = prepare(session, "insert-pictures", set("B2", image, [png]), set("B3", { ...image, alt: "Other label" }));
    expect(session.imageAsset(png.id)).toBeUndefined();
    expect(pending.changedCells).toBe(2);
    await session.commit(pending.id);
    expect(session.snapshot().imageAssets).toEqual([png]);
    expect(session.imageAsset(png.id)).toEqual(png);
    expect(log[0]?.draft.imageAssets).toEqual([png]);
    await replica.replay(structuredClone(log[0]!));
    expect(replica.session.snapshot()).toEqual(session.snapshot());

    await session.commit(prepare(session, "clear", { name: "clearCells", target: parseWorkbookRange("items", "B2:B3"), params: {} }).id);
    expect(session.snapshot().imageAssets).toBeUndefined();
    await session.undo("undo-clear");
    expect(session.snapshot().imageAssets).toEqual([png]);
    expect(log[2]?.draft.imageAssets).toBeUndefined();

    await session.undo("undo-insert");
    expect(session.snapshot().imageAssets).toBeUndefined();
    expect(log[3]?.draft.imageAssets).toBeUndefined();
    await session.redo("redo-insert");
    expect(session.snapshot().imageAssets).toEqual([png]);
    expect(log[4]?.draft.imageAssets).toBeUndefined();
    for (const entry of log.slice(1)) await replica.replay(structuredClone(entry));
    expect(replica.session.snapshot()).toEqual(session.snapshot());
  } finally { await Promise.all([session.close(), replica.session.close()]); }
});

it("rejects missing and invalid assets, and keeps cancelled or unauthorized media out of the published checkpoint", async () => {
  let allowed = true;
  const session = await openWorkbook(seed, { authorizeWrite: () => allowed });
  try {
    expect(() => prepare(session, "missing", set("B2", image))).toThrow(/image asset/i);
    expect(() => prepare(session, "invalid", set("B2", image, [{ ...png, mimeType: "image/jpeg" }]))).toThrow(/PNG|JPEG/);
    const cancelled = prepare(session, "cancelled", set("B2", image, [png]));
    session.cancel(cancelled.id);
    expect(session.imageAsset(png.id)).toBeUndefined();

    const guarded = prepare(session, "guarded", set("B2", image, [png]));
    allowed = false;
    await expect(session.commit(guarded.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(session.snapshot()).toEqual(seed);
  } finally { await session.close(); }
});

it("applies a full-height image column without changing earlier inputs and follows row edits", async () => {
  const session = await openWorkbook(seed);
  try {
    const target = parseWorkbookRange("items", "A2:A1048576");
    await session.commit(prepare(session, "image-column", { name: "setDataValidation", target, params: { type: "image" } }).id);
    const text = prepare(session, "blocked", set("A2", { kind: "value", value: "Looks like a photo" }));
    await expect(session.commit(text.id)).rejects.toMatchObject({ code: "validation-blocked" });
    await session.commit(prepare(session, "insert", set("A2", image, [png])).id);
    await session.commit(prepare(session, "move", { name: "insertRows", target: parseWorkbookRange("items", "A2"), params: {} }).id);
    expect(session.readCell({ sheetId: "items", row: 0, column: 0 }).input).toEqual({ kind: "value", value: "Name" });
    expect(session.readCell({ sheetId: "items", row: 1, column: 0 }).input).toBeNull();
    expect(session.readCell({ sheetId: "items", row: 2, column: 0 })).toMatchObject({ input: image, result: { status: "error", code: "#VALUE!" } });
    expect(session.snapshot().imageAssets).toHaveLength(1);
  } finally { await session.close(); }
});

it("moves floating pictures atomically and reuses their media through sheet copy, history and replay", async () => {
  const log: WorkbookJournalEntry[] = [];
  let protectDestination = false;
  const authority = await openWorkbookJournal(seed, {
    persist(entry) { log.push(entry); return undefined; },
    authorizeWrite: ranges => !protectDestination || ranges.every(range => range.startColumn < 4)
  });
  const follower = await openWorkbookJournal(seed, { isEditable: () => false });
  const { session } = authority;
  const target = parseWorkbookRange("items", "A1:B3");
  const id = "51f9d46d-be2c-45ae-a07f-ec2b2b319728";
  try {
    const insertion = prepare(session, "add-float", { name: "createFloatingPicture", target,
      params: { id, assetId: png.id, imageAssets: [png], name: "Stock label" } });
    expect(insertion.pictureChanges?.[0]?.after).toMatchObject({ id, assetId: png.id });
    expect(session.pictures()).toEqual([]);
    await session.commit(insertion.id);
    expect(session.readCell({ sheetId: "items", row: 0, column: 0 }).input).toEqual({ kind: "value", value: "Name" });
    const initial = session.pictures()[0]!;

    const edit = { name: "updateFloatingPicture", target,
      params: { id, position: { from: { cell: "F2" }, to: { cell: "H5", x: 12, y: 4 } } } };
    const guarded = prepare(session, "move-float-guarded", edit);
    protectDestination = true;
    await expect(session.commit(guarded.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(session.pictures()).toEqual([initial]);
    protectDestination = false;
    await session.commit(prepare(session, "move-float", edit).id);
    const moved = session.pictures()[0]!;
    expect(moved.anchor.to).toEqual({ column: 7, row: 4, x: 12, y: 4 });
    await session.commit(prepare(session, "insert-above-picture", { name: "insertRows",
      target: parseWorkbookRange("items", "A2"), params: {} }).id);
    expect(session.pictures()[0]?.anchor.from.row).toBe(moved.anchor.from.row + 1);
    await session.undo("restore-float-row");
    expect(session.pictures()).toEqual([moved]);
    await session.commit(prepare(session, "copy-picture-sheet", { name: "duplicateWorksheet", target, params: {} }).id);
    expect(session.pictures()).toHaveLength(2);
    expect(new Set(session.pictures().map(item => item.id)).size).toBe(2);
    expect(session.snapshot().imageAssets).toEqual([png]);
    await session.undo("undo-copy");
    await session.commit(prepare(session, "remove-float", { name: "deleteFloatingPicture", target, params: { id } }).id);
    expect(session.pictures()).toEqual([]);
    expect(session.snapshot().imageAssets).toBeUndefined();
    await session.undo("undo-remove-float");
    expect(session.pictures()).toEqual([moved]);
    for (const entry of log) await follower.replay(structuredClone(entry));
    expect(follower.session.snapshot()).toEqual(session.snapshot());
  } finally { await Promise.all([session.close(), follower.session.close()]); }
});

it("authorizes the full fixed-size picture and retains its extent when its origin row is removed", async () => {
  const log: WorkbookJournalEntry[] = [];
  const covered = parseWorkbookRange("items", "C3");
  let protect = false;
  const authority = await openWorkbookJournal(seed, { drawingDigitWidth: 9, persist(entry) { log.push(entry); },
    authorizeWrite: ranges => !protect || ranges.every(range => range.startRow > covered.endRow || range.endRow < covered.startRow
      || range.startColumn > covered.endColumn || range.endColumn < covered.startColumn) });
  const viewer = await openWorkbookJournal(seed, { isEditable: () => false });
  const { session } = authority;
  const target = parseWorkbookRange("items", "B2");
  const id = "51f9d46d-be2c-45ae-a07f-ec2b2b319728";
  try {
    await session.commit(prepare(session, "add-fixed-picture", { name: "createFloatingPicture", target, params: {
      id, assetId: png.id, imageAssets: [png],
      position: { from: { cell: "B2", x: 5, y: 4 }, to: { cell: "D5", x: 5, y: 14 } }
    } }).id);
    await session.commit(prepare(session, "fix-picture-size", { name: "updateFloatingPicture", target, params: { id, resizeWithCells: false } }).id);
    const first = session.pictures()[0]!;
    expect(first).toMatchObject({ resizeWithCells: false, anchor: { to: { row: 1, column: 1, x: 145, y: 68 } } });
    const guarded = prepare(session, "set-fixed-picture-name", { name: "updateFloatingPicture", target, params: { id, name: "Guarded" } });
    protect = true;
    await expect(session.commit(guarded.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(session.pictures()).toEqual([first]);
    protect = false;

    await session.commit(prepare(session, "widen-picture-column", { name: "setWorksheetDimension", target,
      params: { axis: "column", size: 24 } }).id);
    expect(session.pictures()).toEqual([first]);
    await session.commit(prepare(session, "insert-picture-row", { name: "insertRows", target, params: { position: "before" } }).id);
    expect(session.pictures()[0]?.anchor).toMatchObject({ from: { row: 2 }, to: { row: 2 } });
    await session.commit(prepare(session, "delete-origin-row", { name: "deleteRows", target: parseWorkbookRange("items", "B3"), params: {} }).id);
    const relocated = session.pictures()[0]!;
    expect(relocated).toMatchObject({ resizeWithCells: false, anchor: {
      from: { row: 2, column: 1, x: 5, y: 0 }, to: { row: 2, column: 1, x: 145, y: 64 }
    } });
    await session.undo("undo-picture-deletion");
    expect(session.pictures()[0]?.anchor.from.y).toBe(4);
    await session.redo("redo-picture-deletion");
    expect(session.pictures()).toEqual([relocated]);
    for (const entry of log) await viewer.replay(structuredClone(entry));
    expect(viewer.session.snapshot()).toEqual(session.snapshot());
  } finally { await Promise.all([session.close(), viewer.session.close()]); }
});
