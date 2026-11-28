import { MemoryReceiptStore, copy, type ReceiptLookup } from "@quirekit/collab-service";
import type { Receipt } from "../protocol/types";
import type { LinearSnapshot, LinearStore, LinearWrite, StoredEntry } from "./types";

/** In-process storage of one document; atomic per write, without disk durability. */
export class MemoryLinearStore implements LinearStore {
  private readonly receipts = new MemoryReceiptStore<Receipt>();
  private readonly latest = new Map<string, Receipt>();
  private readonly retired = new Set<string>();
  private snapshots: LinearSnapshot[];
  private entries: StoredEntry[] = [];
  private records = 0;

  /** @param snapshot - Initial document at its generation and version. */
  constructor(snapshot: LinearSnapshot) { this.snapshots = [copy(snapshot)]; }

  /** @returns The earliest retained snapshot and the entries after it. */
  async load() { return copy({ snapshot: this.snapshots[0]!, entries: this.entries }); }

  /** @returns Stored snapshots, oldest first. */
  get stored(): readonly LinearSnapshot[] { return this.snapshots; }

  /** @param client - Client id. @param attempt - Attempt id. @returns Stored facts. */
  async lookup(client: string, attempt: string): Promise<ReceiptLookup<Receipt>> {
    if (this.retired.has(client)) return { actorId: null, attempt: null, accepted: null, expired: true };
    return this.receipts.lookup(client, attempt, "");
  }

  /** @param client - Client id. @returns Latest receipt. */
  async last(client: string): Promise<Receipt | null> { return copy(this.latest.get(client) ?? null); }

  /** @param write - Receipt and entries. @returns Completion. */
  async append(write: LinearWrite): Promise<void> {
    const owned = copy(write);
    if (this.retired.has(owned.attempt.clientId)) throw new Error("Client retired");
    const version = this.snapshots[0]!.version + this.entries.length;
    if (owned.entries.length > 0 && owned.attempt.receipt.version !== version + owned.entries.length) throw new Error("Write does not follow the stored version");
    this.receipts.check(owned.attempt, owned.operations);
    this.receipts.retain(owned.attempt, owned.operations);
    this.entries.push(...owned.entries);
    this.latest.set(owned.attempt.clientId, owned.attempt.receipt);
  }

  /** @param snapshot - Snapshot at an entry boundary. @returns Completion. */
  async snapshot(snapshot: LinearSnapshot): Promise<void> {
    const first = this.snapshots[0]!;
    if (snapshot.generation !== first.generation || snapshot.version > first.version + this.entries.length) throw new Error("Snapshot does not belong to the stored log");
    if (snapshot.version <= this.snapshots.at(-1)!.version) return;
    this.snapshots.push(copy(snapshot));
  }

  /** @param version - Oldest version still served. @returns First retained version. */
  async trim(version: number): Promise<number> {
    let index = -1;
    this.snapshots.forEach((snapshot, at) => { if (snapshot.version <= version) index = at; });
    if (index <= 0) return this.snapshots[0]!.version;
    const base = this.snapshots[index]!;
    this.entries = this.entries.slice(base.version - this.snapshots[0]!.version);
    this.snapshots = this.snapshots.slice(index);
    return base.version;
  }

  /** @param snapshot - Replacement under a new generation. @returns Completion. */
  async replace(snapshot: LinearSnapshot): Promise<void> {
    this.snapshots = [copy(snapshot)];
    this.entries = [];
    this.records = snapshot.version;
  }

  /** @returns Record watermark. */
  async recordWatermark(): Promise<number> { return this.records; }

  /** @param generation - Generation. @param version - Watermark. @returns Completion. */
  async setRecordWatermark(generation: string, version: number): Promise<void> {
    if (generation === this.snapshots[0]!.generation) this.records = Math.max(this.records, version);
  }

  /** @param client - Client id. @returns Completion. */
  async retire(client: string): Promise<void> { this.retired.add(client); }
}
