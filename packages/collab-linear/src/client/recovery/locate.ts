import type { Node } from "@quirekit/pm-model";
import { diffDocuments } from "../../diff/docs";
import { projectDelta } from "../../project/project";
import type { ClientCore } from "../core";
import { dispatchOwn, forgetHistory, markOwn } from "../dispatch";
import { rebuildPending } from "./withdraw";

/** Most unsent changes tried, newest first, when looking for the one a guard refuses. */
const LOCATE_LIMIT = 16;

/**
 * Finds the unsent change that makes the editor's guards refuse the expected
 * document and withdraws only that one, simulating each candidate on the
 * editor first.
 *
 * @param core - Client state.
 * @param confirmed - Authority document at the confirmed version.
 * @returns False when no single unsent change explains the refusal.
 */
export function withdrawRefused(core: ClientCore, confirmed: Node): boolean {
  const state = core.host.getState();
  const candidates = core.pending.list.filter((change) => !core.pending.isSent(change.seq)).reverse().slice(0, LOCATE_LIMIT);
  for (const candidate of candidates) {
    const rebuilt = rebuildPending(state.schema, confirmed, core.pending.list, candidate.seq);
    if (rebuilt.dropped.some((seq) => core.pending.isSent(seq))) continue;
    const projection = projectDelta(state, diffDocuments(state.schema, state.doc, rebuilt.target));
    if (core.host.admits?.(markOwn(projection.transaction)) !== true) continue;
    core.pending.replace(rebuilt.pending);
    core.counters.withdrawn += rebuilt.dropped.length;
    core.host.recover?.({ cause: "withdrawn", doc: state.doc, changes: rebuilt.dropped.length });
    if (!dispatchOwn(core, projection.transaction, projection.target)) return false;
    forgetHistory(core);
    return true;
  }
  return false;
}
