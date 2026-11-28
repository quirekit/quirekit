import type { LogEntry } from "../authority/types";
import { chainEntries } from "../protocol/hash";
import type { WireEntry } from "../protocol/types";

/** Hashes and acceptance times of the versions a room still serves entries for. */
export class ChainWindow {
  private hashes: string[];
  private times: number[];

  /** @param start - First version held. @param hash - Hash at that version. @param at - When that version was accepted. */
  constructor(private start: number, hash: string, at = 0) { this.hashes = [hash]; this.times = [at]; }

  /** @returns First version held. */
  get first(): number { return this.start; }

  /** @param version - Version. @returns When it was accepted, or undefined outside the window. */
  acceptedAt(version: number): number | undefined { return version < this.start ? undefined : this.times[version - this.start]; }

  /** @param version - New first version; earlier hashes are forgotten. */
  trim(version: number): void {
    const drop = Math.min(Math.max(0, version - this.start), this.hashes.length - 1);
    this.hashes = this.hashes.slice(drop); this.times = this.times.slice(drop); this.start += drop;
  }

  /** @returns Latest version. */
  get version(): number { return this.start + this.hashes.length - 1; }

  /** @returns Hash at the latest version. */
  get hash(): string { return this.hashes.at(-1)!; }

  /** @param version - Version. @returns Its hash, or undefined outside the window. */
  hashAt(version: number): string | undefined { return version < this.start ? undefined : this.hashes[version - this.start]; }

  /** @param entries - Accepted entries following the latest version. @returns Their wire form, chained onto the latest hash. */
  chain(entries: readonly LogEntry[]): WireEntry[] { return chainEntries(this.hash, entries).entries; }

  /** @param entries - Chained entries now committed after the latest version. @param at - Acceptance time. */
  append(entries: readonly { readonly hash: string; readonly acceptedAt?: number }[], at = 0): void {
    for (const entry of entries) { this.hashes.push(entry.hash); this.times.push(entry.acceptedAt ?? at); }
  }

  /**
   * Entries a client at a version needs, when the window still holds that version with the same hash.
   *
   * @param version - Client's version.
   * @param hash - Client's hash at it.
   * @param log - Reads the entries after a version.
   * @returns Wire entries, or null when the client must take a snapshot.
   */
  since(version: number, hash: string | null, log: (version: number) => readonly LogEntry[]): WireEntry[] | null {
    if (version < this.start || version > this.version || hash === null || this.hashAt(version) !== hash) return null;
    return chainEntries(hash, log(version)).entries;
  }
}
