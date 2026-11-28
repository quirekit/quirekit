import type { ClientMessage } from "../protocol/types";
import type { RoomState } from "./state";
import type { LinearStore, RoomMessage } from "./types";

/**
 * The welcome for a hello once the room's queue reached it (R6, R7): the
 * entries the client lacks when it holds a version of this generation the
 * room still serves, a snapshot otherwise, and the client's last receipt. A
 * retired client id gets the document with an `expired` refusal, so it
 * resets under a new id (L7).
 *
 * @param state - Room state.
 * @param store - Storage.
 * @param client - Client id of the connection.
 * @param hello - The hello.
 * @returns The welcome, and whether the client joins the room.
 */
export async function welcomeFor(state: RoomState, store: LinearStore, client: string, hello: Extract<ClientMessage, { type: "hello" }>): Promise<{ readonly message: RoomMessage; readonly joins: boolean }> {
  const base = { type: "welcome" as const, request: hello.request, version: state.version, hash: state.hash };
  if ((await store.lookup(client, "")).expired === true) return { message: { ...base, snapshot: state.authority.doc.toJSON(), refused: "expired" }, joins: false };
  const last = await store.last(client);
  const entries = hello.generation === state.generation ? state.since(hello.version, hello.hash) : null;
  return { message: { ...base, ...(entries === null ? { snapshot: state.authority.doc.toJSON() } : { entries }), ...(last === null ? {} : { last }) }, joins: true };
}
