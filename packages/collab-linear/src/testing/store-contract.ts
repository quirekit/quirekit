import { expect, it } from "vitest";
import { chainStart } from "../protocol/hash";
import type { Receipt } from "../protocol/types";
import type { LinearSnapshot, LinearStore, LinearWrite, StoredEntry } from "../server/types";

/** @param generation - Generation. @param version - Version. @param text - Marker. @returns Snapshot. */
const snapshotOf = (generation: string, version: number, text: string): LinearSnapshot => ({ generation, version, hash: `${chainStart(generation)}-${version}`, doc: { type: "doc", text }, at: version });

/** @param client - Client. @param seq - Seq. @param version - Version after it. @returns Stored entry. */
const entryOf = (client: string, seq: number, version: number): StoredEntry => ({ client, seq, delta: { m: [], o: [version] }, hash: `h${version}`, actor: `actor-${client}`, acceptedAt: version });

/** @param client - Client. @param attempt - Attempt. @param entries - Accepted entries. @param version - Version after them. @param rejected - Whether the first change was rejected. @returns Write. */
function writeOf(client: string, attempt: string, entries: readonly StoredEntry[], version: number, rejected = false): LinearWrite {
  const receipt: Receipt = { attempt, version, outcomes: rejected ? [{ seq: 99, status: "rejected", reason: "no" }] : entries.map((entry) => ({ seq: entry.seq, status: "accepted" as const })) };
  return { attempt: { clientId: client, actorId: `actor-${client}`, attemptId: attempt, request: `{"attempt":"${attempt}"}`, receipt }, operations: entries.map((entry) => String(entry.seq)), entries };
}

/**
 * The storage contract every route C store meets (R2, R11, R12, R16, 6.1).
 *
 * @param open - Creates an empty store of one document from its initial snapshot.
 */
export function linearStoreContract(open: (initial: LinearSnapshot) => Promise<LinearStore>): void {
  it("appends receipts with entries atomically and answers repeats from storage", async () => {
    const store = await open(snapshotOf("g", 0, "start"));
    expect(await store.load()).toMatchObject({ snapshot: { version: 0, doc: { text: "start" } }, entries: [] });
    await store.append(writeOf("a", "a1", [entryOf("a", 0, 1), entryOf("a", 1, 2)], 2));
    await store.append(writeOf("b", "b1", [], 2, true));
    await expect(store.append(writeOf("b", "b2", [entryOf("b", 0, 9)], 9))).rejects.toThrow();
    await expect(store.append(writeOf("a", "a1", [], 2))).rejects.toThrow();
    const loaded = await store.load();
    expect(loaded.entries.map((entry) => [entry.client, entry.seq, entry.actor])).toEqual([["a", 0, "actor-a"], ["a", 1, "actor-a"]]);
    expect((await store.lookup("a", "a1")).attempt?.receipt.version).toBe(2);
    expect((await store.lookup("b", "b1")).attempt?.receipt.outcomes[0]).toMatchObject({ status: "rejected" });
    expect((await store.lookup("a", "missing")).attempt).toBeNull();
    expect(await store.last("b")).toMatchObject({ attempt: "b1" });
    expect(await store.last("c")).toBeNull();
  });

  it("trims to a stored snapshot and keeps receipts", async () => {
    const store = await open(snapshotOf("g", 0, "start"));
    for (let version = 1; version <= 4; version++) await store.append(writeOf("a", `a${version}`, [entryOf("a", version, version)], version));
    await store.snapshot(snapshotOf("g", 2, "two"));
    await expect(store.snapshot(snapshotOf("other", 3, "x"))).rejects.toThrow();
    expect(await store.trim(3)).toBe(2);
    const loaded = await store.load();
    expect(loaded.snapshot).toMatchObject({ version: 2, doc: { text: "two" } });
    expect(loaded.entries.map((entry) => entry.seq)).toEqual([3, 4]);
    expect((await store.lookup("a", "a1")).attempt?.receipt.version).toBe(1);
    expect(await store.trim(1)).toBe(2);
  });

  it("keeps a record watermark per generation", async () => {
    const store = await open(snapshotOf("g", 0, "start"));
    expect(await store.recordWatermark()).toBe(0);
    await store.setRecordWatermark("g", 3);
    await store.setRecordWatermark("g", 2);
    await store.setRecordWatermark("other", 9);
    expect(await store.recordWatermark()).toBe(3);
    await store.replace(snapshotOf("g2", 0, "new"));
    expect(await store.recordWatermark()).toBe(0);
  });

  it("replaces the document under a new generation and retires client ids", async () => {
    const store = await open(snapshotOf("g", 0, "start"));
    await store.append(writeOf("a", "a1", [entryOf("a", 0, 1)], 1));
    await store.replace(snapshotOf("g2", 0, "new"));
    expect(await store.load()).toMatchObject({ snapshot: { generation: "g2", doc: { text: "new" } }, entries: [] });
    expect((await store.lookup("a", "a1")).attempt).not.toBeNull();
    await store.retire("a");
    await store.retire("never-wrote");
    expect((await store.lookup("a", "a2")).expired).toBe(true);
    expect((await store.lookup("never-wrote", "")).expired).toBe(true);
    await expect(store.append(writeOf("a", "a2", [entryOf("a", 1, 1)], 1))).rejects.toThrow();
  });
}
