import { canonical } from "@quirekit/collab-service";
import { v4 as uuidv4 } from "uuid";
import { behalfClient } from "../protocol/behalf";
import type { ClientMessage, Receipt } from "../protocol/types";
import type { WireDelta } from "../wire/codec";
import type { RoomSubmissions } from "./submissions";
import type { LinearPeer, RoomEdit, RoomEditResult } from "./types";

/**
 * Submits a change on a member's behalf, under a client id of its own.
 *
 * @param submissions - The room's submissions, while the room runs this alone.
 * @param edit - Who it is for and where it starts.
 * @param delta - The change.
 * @param version - Reads the room's version.
 * @returns The outcome.
 * @throws When the change could not be stored.
 */
export async function submitFor(submissions: RoomSubmissions, edit: RoomEdit, delta: WireDelta, version: () => number): Promise<RoomEditResult> {
  let receipt: Receipt | undefined;
  const peer: LinearPeer = { client: behalfClient(edit.actor.id), actor: { ...edit.actor, writable: true }, close: () => undefined,
    send: (message) => { if (message.type === "result") receipt = message; } };
  const message: Extract<ClientMessage, { type: "submit" }> = { type: "submit", generation: edit.base.generation, attempt: uuidv4(), version: edit.base.version,
    changes: [{ seq: 1, delta, ...(edit.activity === undefined ? {} : { activity: edit.activity }) }] };
  if (!await submissions.execute(peer, message, canonical(message))) throw new Error("The change could not be stored");
  const outcome = receipt?.outcomes[0];
  if (outcome === undefined) return { accepted: false, version: version(), reason: "closed" };
  if (outcome.status === "accepted") return { accepted: true, version: version() };
  return { accepted: false, version: version(), reason: outcome.status === "rejected" ? outcome.reason : "stale" };
}
