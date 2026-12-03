import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openSqliteWorkbookRoomStore } from "../../node/sqlite";
import { openWorkbookRoom } from "../authority";
import type { WorkbookRoomMember, WorkbookRoomStore } from "../types";
import { readWorkbookRoomCheckpoint } from "../versions/checkpoint";
import type { WorkbookRoomFinalizationAction } from "./types";

const id = "order-finalization";
const seed: WorkbookSnapshot = { version: 1, id: "orders", name: "订单", revision: 0, sheets: [{
  id: "orders", name: "订单", cells: [{ row: 0, column: 0, input: { kind: "value", value: 40 } }]
}] };

it("binds confirmations to one durable checkpoint and restores content and its status in one operation", async () => {
  const dir = await mkdtemp(join(tmpdir(), "quirekit-finalization-"));
  const file = join(dir, "rooms.sqlite");
  let store = openSqliteWorkbookRoomStore(file);
  store.create(id, seed);
  let refuseWrite = false;
  let allowed = true;
  /** @param actor - Fixture identity. @returns Current grant for this room. */
  function member(actor: string): WorkbookRoomMember | null {
    if (!allowed && actor === "reader") return null;
    return { id: actor, name: actor, readable: true, writable: actor !== "reader", manageFinalizations: actor === "owner", restoreVersions: actor === "owner" };
  }
  /** @returns Storage providing one controlled write failure. */
  function storage(): WorkbookRoomStore {
    return { ...store, append(room, head, record) {
      if (refuseWrite) throw new Error("storage failed");
      return store.append(room, head, record);
    } };
  }
  let room = await openWorkbookRoom({ id, term: store.acquire(id), store: storage(), member, finalization: true });
  /** @returns Current authorized room facts. */
  const reader = () => {
    const { sequence, revision } = store.head(id)!;
    return room.sync("reader", { sequence, revision });
  };
  /** @param actor - Fixture actor. @param operationId - Retry identity. @param action - User decision.
   * @param basis - Exact reviewed head. @returns Durable room outcome. */
  const decide = (actor: string, operationId: string, action: WorkbookRoomFinalizationAction, basis = reader().head) =>
    room.submit(actor, { kind: "finalize", action, operationId, basis });
  /** @param value - New amount. @param operationId - Retry identity. @returns Checked content publication. */
  const edit = (value: number, operationId: string) => room.submit("editor", { kind: "edit", operationId, basis: reader().head,
    commands: [{ name: "setCells", target: parseWorkbookRange("orders", "A1"), params: { cells: [[{ kind: "value", value }]] } }] });

  try {
    expect(reader().finalization).toMatchObject({ status: "draft", canMark: false });
    await expect(decide("editor", "unauthorized", { kind: "mark" })).rejects.toMatchObject({ code: "permission-denied" });
    refuseWrite = true;
    await expect(decide("owner", "mark", { kind: "mark" })).rejects.toThrow("storage failed");
    expect(reader().head).toEqual({ sequence: 0, revision: 0 });
    refuseWrite = false;
    const marked = await decide("owner", "mark", { kind: "mark" });
    const sequence = marked.sequence;
    const basis = reader().head;
    expect(reader().finalization).toMatchObject({ status: "current", current: { sequence, revision: 0, confirmations: 1 }, confirmed: false });
    await expect(decide("reader", "before-mark", { kind: "confirm", sequence }, { sequence: 0, revision: 0 }))
      .rejects.toMatchObject({ code: "stale-revision" });
    const [first] = await Promise.all([
      decide("reader", "read-confirm", { kind: "confirm", sequence }, basis),
      decide("editor", "edit-confirm", { kind: "confirm", sequence }, basis)
    ]);
    await expect(decide("reader", "read-confirm", { kind: "confirm", sequence }, basis)).resolves.toEqual(first);
    expect(reader().finalization).toMatchObject({ status: "current", current: { confirmations: 3 }, confirmed: true });
    expect(room.finalizations("reader", { kind: "confirmations", sequence })).toMatchObject({
      entries: [{ author: "owner" }, { author: "reader" }, { author: "editor" }], next: null
    });
    expect(reader().history).toEqual({ undo: false, redo: false });
    await edit(40, "no-op");
    expect(reader().finalization?.status).toBe("current");
    await edit(41, "actual-edit");
    expect(reader().finalization).toMatchObject({ status: "changed", latest: { sequence, confirmations: 3 } });
    await expect(decide("reader", "late-confirm", { kind: "confirm", sequence })).rejects.toMatchObject({ code: "stale-revision" });
    await expect(decide("editor", "restore-by-editor", { kind: "restore", sequence })).rejects.toMatchObject({ code: "permission-denied" });
    const restore = await decide("owner", "restore", { kind: "restore", sequence });
    expect(restore.receipt.restoredFromRevision).toBe(0);
    expect(reader().finalization).toMatchObject({ status: "current", current: { sequence, confirmations: 3 }, confirmed: true });
    expect((await readWorkbookRoomCheckpoint(store, id, restore.sequence)).sheets[0]?.cells[0]?.input).toMatchObject({ value: 40 });
    await room.submit("owner", { kind: "undo", operationId: "undo", basis: reader().head });
    expect(reader().finalization?.status).toBe("changed");
    expect((await readWorkbookRoomCheckpoint(store, id, reader().head.sequence)).sheets[0]?.cells[0]?.input).toMatchObject({ value: 41 });
    const redo = await room.submit("owner", { kind: "redo", operationId: "redo", basis: reader().head });
    expect(reader().finalization?.status).toBe("current");
    expect((await readWorkbookRoomCheckpoint(store, id, redo.sequence)).sheets[0]?.cells[0]?.input).toMatchObject({ value: 40 });
    await expect(decide("editor", "cancel-by-editor", { kind: "cancel", sequence })).rejects.toMatchObject({ code: "permission-denied" });
    await decide("owner", "cancel", { kind: "cancel", sequence });
    expect(reader().finalization?.status).toBe("draft");
    await decide("owner", "enable-editors", { kind: "settings", editorsCanMark: true });
    const second = await decide("editor", "mark-by-editor", { kind: "mark" });
    await expect(decide("reader", "outdated-confirm", { kind: "confirm", sequence })).rejects.toMatchObject({ code: "stale-revision" });
    expect(room.activity("reader", {}).entries.slice(0, 4).map(entry => entry.categories)).toEqual([
      ["markFinal"], ["finalizationPolicy"], ["cancelFinal"], ["restoreFinal"]
    ]);
    const readableBasis = reader().head;
    allowed = false;
    expect(() => room.finalizations("reader", { kind: "history" })).toThrow(/no current workbook access/u);
    await expect(decide("reader", "withdrawn", { kind: "confirm", sequence: second.sequence }, readableBasis))
      .rejects.toMatchObject({ code: "permission-denied" });
    allowed = true;
    room.destroy();
    await room.drain();
    store.close();
    store = openSqliteWorkbookRoomStore(file);
    room = await openWorkbookRoom({ id, term: store.acquire(id), store, member, finalization: true });
    expect(reader().finalization).toMatchObject({ status: "current", current: { sequence: second.sequence, author: "editor" }, editorsCanMark: true });
    expect(room.finalizations("reader", { kind: "history" })).toMatchObject({ entries: [
      { sequence: second.sequence, confirmations: 1 }, { sequence, confirmations: 3 }
    ] });
  } finally { room.destroy(); await room.drain(); store.close(); await rm(dir, { recursive: true, force: true }); }
});
