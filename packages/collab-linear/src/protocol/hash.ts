import { canonical } from "@quirekit/collab-service";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";
import { v4 as uuidv4 } from "uuid";
import type { LogEntry } from "../authority/types";
import { encodeWire } from "../wire/codec";
import type { WireEntry } from "./types";

/** @returns A new storage generation id (6.1): a uuid, never a counter. */
export function newGeneration(): string { return uuidv4(); }

/**
 * Hash of version 0 of a generation, where the chain starts.
 *
 * @param generation - Storage generation.
 * @returns Hex SHA-256.
 */
export function chainStart(generation: string): string {
  return bytesToHex(sha256(utf8ToBytes(`quirekit-linear/${generation}`)));
}

/**
 * Chains one entry onto the previous hash. Clients compute it while applying
 * entries, so it is synchronous; it covers what every member applies and
 * nothing that is stored but not broadcast.
 *
 * @param previous - Hash of the version before the entry.
 * @param entry - Accepted entry.
 * @returns Hex SHA-256 of the previous hash and the entry's canonical wire form.
 */
export function chainEntry(previous: string, entry: LogEntry): string {
  const body = canonical([entry.client, entry.seq, encodeWire(entry.delta), entry.repair === undefined ? null : encodeWire(entry.repair)]);
  return bytesToHex(sha256(utf8ToBytes(`${previous}\n${body}`)));
}

/**
 * Encodes entries for the wire, chaining their hashes.
 *
 * @param previous - Hash of the version before the first entry.
 * @param entries - Accepted entries in order.
 * @returns Wire entries and the hash after the last one.
 */
export function chainEntries(previous: string, entries: readonly LogEntry[]): { readonly entries: WireEntry[]; readonly hash: string } {
  let hash = previous;
  const wire = entries.map((entry) => {
    hash = chainEntry(hash, entry);
    return entry.repair === undefined
      ? { client: entry.client, seq: entry.seq, delta: encodeWire(entry.delta), hash }
      : { client: entry.client, seq: entry.seq, delta: encodeWire(entry.delta), repair: encodeWire(entry.repair), hash };
  });
  return { entries: wire, hash };
}
