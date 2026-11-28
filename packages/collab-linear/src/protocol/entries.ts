import type { LogEntry } from "../authority/types";
import { decodeWire } from "../wire/codec";
import type { WireEntry } from "./types";

/**
 * Decodes a wire entry into a log entry.
 *
 * @param entry - Entry as broadcast or stored.
 * @returns Log entry.
 */
export function decodeEntry(entry: Pick<WireEntry, "client" | "seq" | "delta" | "repair">): LogEntry {
  return { client: entry.client, seq: entry.seq, delta: decodeWire(entry.delta), ...(entry.repair === undefined ? {} : { repair: decodeWire(entry.repair) }) };
}
