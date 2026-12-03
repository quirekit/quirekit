import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openSqliteWorkbookRoomStore } from "../../node/sqlite";
import { openWorkbookRoom } from "../authority";
import type { WorkbookRoomEdit, WorkbookRoomMember, WorkbookRoomRestore, WorkbookRoomStore } from "../types";
import { readWorkbookRoomCheckpoint } from "./checkpoint";

const seed: WorkbookSnapshot = { version: 1, id: "report", name: "Orders", revision: 0, sheets: [{ id: "orders", name: "Orders", cells: [] }] };
const sheet = parseWorkbookRange("orders", "A1");
const roomId = "versions";

/** @param actor - Authenticated account. @returns One owner, an editor, and a reader. */
function member(actor: string): WorkbookRoomMember {
  return { id: actor, name: actor, readable: true, writable: actor !== "reader", restoreVersions: actor === "owner" };
}

it("commits exactly one restore, preserves old revisions, and enforces whole-book authorization and the reviewed head", async () => {
  const dir = await mkdtemp(join(tmpdir(), "quirekit-versions-"));
  const filename = join(dir, "rooms.sqlite");
  const store = openSqliteWorkbookRoomStore(filename);
  store.create(roomId, seed);
  let rejected = false;
  const storage: WorkbookRoomStore = {
    ...store,
    append(id, head, record) { if (rejected) throw new Error("storage rejected"); return store.append(id, head, record); }
  };
  const room = await openWorkbookRoom({ id: roomId, term: store.acquire(roomId), store: storage, member });
  /** @returns Exact current confirmed room revision. */
  const head = () => room.sync("reader", null).head;
  /** @param value - Order amount. @param operationId - Retry identity. @returns A literal workbook write. */
  const edit = (value: number, operationId: string): WorkbookRoomEdit => ({ kind: "edit", operationId, basis: head(),
    commands: [{ name: "setCells", target: sheet, params: { cells: [[{ kind: "value", value }]] } }] });

  try {
    await room.submit("owner", edit(10, "one"));
    await room.submit("editor", edit(20, "two"));
    await room.submit("editor", edit(20, "no-change"));
    store.nameVersion(roomId, 1, "  核准版  ");
    expect(store.versions(roomId, undefined, true).entries).toEqual([expect.objectContaining({ sequence: 1, name: "核准版", author: "owner" })]);
    expect(store.versions(roomId, undefined, false).entries.map(({ sequence }) => sequence)).toEqual([2, 1, 0]);
    const request: WorkbookRoomRestore = { kind: "restore", operationId: "restore", sequence: 1, basis: head() };
    await expect(room.submit("reader", request)).rejects.toMatchObject({ code: "permission-denied" });
    await expect(room.submit("editor", request)).rejects.toMatchObject({ code: "permission-denied" });
    await expect(room.submit("owner", { ...request, basis: { sequence: 2, revision: 2 } })).rejects.toMatchObject({ code: "stale-revision" });
    rejected = true;
    await expect(room.submit("owner", request)).rejects.toThrow("storage rejected");
    expect(head()).toEqual(request.basis);
    rejected = false;
    const done = await room.submit("owner", request);
    expect(done).toMatchObject({ sequence: 4, receipt: { baseRevision: 2, revision: 3, restoredFromRevision: 1 } });
    await expect(room.submit("owner", request)).resolves.toEqual(done);
    expect(room.sync("editor", null).history.undo).toBe(false);
    const live = await readWorkbookRoomCheckpoint(store, roomId, 4);
    expect(live.sheets[0]?.cells[0]?.input).toMatchObject({ value: 10 });
    const undo = await room.submit("owner", { kind: "undo", operationId: "undo-restore", basis: head() });
    expect(undo.receipt).toMatchObject({ revision: 4, restoredFromRevision: 2 });
    const previous = await readWorkbookRoomCheckpoint(store, roomId, undo.sequence);
    expect(previous.sheets[0]?.cells[0]?.input).toMatchObject({ value: 20 });
    const redo = await room.submit("owner", { kind: "redo", operationId: "redo-restore", basis: head() });
    expect(redo.receipt).toMatchObject({ revision: 5, restoredFromRevision: 1 });
    await room.submit("editor", edit(30, "another-edit"));
    await expect(room.submit("owner", { kind: "undo", operationId: "undo-after-edit", basis: head() })).rejects.toMatchObject({ code: "operation-conflict" });
    expect(room.activity("reader", {}).entries.some(entry => entry.categories.includes("restore"))).toBe(true);
    const persisted = openSqliteWorkbookRoomStore(filename);
    try {
      expect(persisted.versions(roomId, undefined, true).entries[0]?.name).toBe("核准版");
      const reopened = await readWorkbookRoomCheckpoint(persisted, roomId, 4);
      expect(reopened).toEqual(live);
      persisted.nameVersion(roomId, 1, null);
      expect(persisted.versions(roomId, undefined, true).entries).toHaveLength(0);
      expect(persisted.versions(roomId, 2, false).entries.map(entry => entry.sequence)).toEqual([1, 0]);
    } finally { persisted.close(); }
  } finally { room.destroy(); await room.drain(); store.close(); await rm(dir, { force: true, recursive: true }); }
});
