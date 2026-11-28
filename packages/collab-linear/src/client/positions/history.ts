import type { Change } from "../../authority/types";
import type { Delta } from "../../types";
import { mapBackward, mapForward } from "./positions";
import type { SharedPosition } from "../types";

/** Accepted changes kept for resolving other members' positions. */
const LIMIT = 512;

/**
 * Recent accepted changes, so a position another member published against
 * an earlier version can be carried to this client's current document.
 */
export class AcceptedHistory {
  // One list per version: the entry's change and the authority's corrections.
  private entries: (readonly Delta[])[] = [];
  private start: number;

  /**
   * Starts at a version with no history.
   *
   * @param version - Authority version.
   */
  constructor(version: number) {
    this.start = version;
  }

  /**
   * Records one accepted version.
   *
   * @param deltas - The entry's changes in order.
   */
  push(deltas: readonly Delta[]): void {
    this.entries.push(deltas);
    if (this.entries.length > LIMIT) { this.entries.shift(); this.start++; }
  }

  /**
   * Forgets every change, after a reset to the authority's document.
   *
   * @param version - Version of that document.
   */
  reset(version: number): void {
    this.entries = [];
    this.start = version;
  }

  /**
   * Expresses a local position against the confirmed document.
   *
   * @param pos - Position in the local document.
   * @param version - Confirmed version.
   * @param pending - Unconfirmed changes on top of it.
   * @returns Shared position; inside unconfirmed inserted content it is where that content starts.
   */
  share(pos: number, version: number, pending: readonly Change[]): SharedPosition {
    let mapped = pos;
    for (let index = pending.length - 1; index >= 0; index--) mapped = mapBackward(pending[index]!.delta, mapped);
    return { version, pos: mapped };
  }

  /**
   * Carries a shared position to the local document.
   *
   * @param position - Position published by another member.
   * @param version - This client's confirmed version.
   * @param pending - Unconfirmed changes on top of it.
   * @param assoc - Side of an insertion at the position to stay on.
   * @returns Local position, or null when the version is newer than this client or older than the history.
   */
  resolve(position: SharedPosition, version: number, pending: readonly Change[], assoc: number): number | null {
    if (position.version > version || position.version < this.start) return null;
    let mapped = position.pos;
    for (let index = position.version - this.start; index < this.entries.length; index++) {
      for (const delta of this.entries[index]!) mapped = mapForward(delta, mapped, assoc);
    }
    for (const change of pending) mapped = mapForward(change.delta, mapped, assoc);
    return mapped;
  }
}
