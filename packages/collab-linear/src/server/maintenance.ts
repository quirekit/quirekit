import { jsonDocument } from "../protocol/json";
import type { RoomState } from "./state";
import type { LinearRoomOptions } from "./types";

/**
 * Takes a periodic snapshot and trims what is out of the retention window
 * (R12). A snapshot is cut at an entry boundary and audited first (4.1); a
 * failed audit is reported and still stored, since the log already holds
 * those versions. Trimming keeps the retained count and age, and never goes
 * past a stored snapshot.
 *
 * @param state - Room state; trimmed in place.
 * @param options - Room configuration.
 * @param now - Current time.
 * @param force - Takes a snapshot even before the policy asks for one.
 * @param records - Record watermark; trimming never passes it (R20).
 * @returns Completion.
 */
export async function maintain(state: RoomState, options: LinearRoomOptions, now: number, force = false, records?: number): Promise<void> {
  const policy = options.retention ?? {};
  const version = state.version, since = version - state.snapshot.version;
  const due = since >= (policy.snapshotEntries ?? 1_000) || (since > 0 && now - state.snapshot.at >= (policy.snapshotMs ?? 5 * 60_000));
  if (!(due || (force && since > 0))) return;
  const doc = state.authority.doc;
  const reason = state.authority.audit(state.snapshot.doc);
  if (reason !== null) options.report?.({ type: "audit-failed", version, reason });
  try {
    await options.store.snapshot({ generation: state.generation, version, hash: state.window.hashAt(version)!, doc: jsonDocument(doc), at: now });
  } catch (error) {
    options.report?.({ type: "snapshot-failed", version, error });
    return;
  }
  state.snapshot = { version, doc, at: now };
  options.report?.({ type: "snapshot", version });
  // The oldest version still owed to clients: enough entries, and enough time.
  let keep = Math.max(state.window.first, version - (policy.entries ?? 10_000));
  const cutoff = now - (policy.ms ?? 30 * 60_000);
  while (keep > state.window.first && (state.window.acceptedAt(keep) ?? now) > cutoff) keep--;
  if (records !== undefined && keep > records) { options.report?.({ type: "trim-deferred", version: keep, records }); keep = records; }
  if (keep <= state.window.first) return;
  const first = await options.store.trim(keep);
  state.trim(first);
}
