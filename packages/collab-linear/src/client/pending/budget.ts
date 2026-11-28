import type { Change } from "../../authority/types";
import { encodeWire } from "../../wire/codec";
import type { SubmissionBudget } from "../types";

const encoder = new TextEncoder();

/**
 * Counts how many of the oldest changes fit one submission (R9). The first
 * change always goes, however large: the transport fragments it (R17) and the
 * server bounds a single change separately.
 *
 * @param changes - Unconfirmed changes in order.
 * @param budget - Change and byte budget.
 * @returns Number of changes to send.
 */
export function fitBudget(changes: readonly Change[], budget: SubmissionBudget): number {
  const most = Math.min(changes.length, budget.changes ?? 64), limit = budget.bytes ?? 1024 * 1024;
  let bytes = 0;
  for (let index = 0; index < most; index++) {
    bytes += encoder.encode(JSON.stringify(encodeWire(changes[index]!.delta))).length;
    if (bytes > limit && index > 0) return index;
  }
  return Math.max(1, most);
}

/**
 * Encoded size of changes.
 *
 * @param changes - Changes.
 * @returns UTF-8 bytes of their wire form.
 */
export function encodedBytes(changes: readonly Change[]): number {
  let bytes = 0;
  for (const change of changes) bytes += encoder.encode(JSON.stringify(encodeWire(change.delta))).length;
  return bytes;
}
