import { v4 as uuidv4 } from "uuid";

/** Start of the client ids the room gives changes it makes on a member's behalf; no connection may use it. */
const PREFIX = "behalf:";

/**
 * Names one change a server makes on a member's behalf. Entries carry the client id to every member, so the member's
 * own pages recognize the change as theirs.
 *
 * @param actor - Actor the change is made for.
 * @returns Client id, used once.
 */
export function behalfClient(actor: string): string {
  return `${PREFIX}${encodeURIComponent(actor)}:${uuidv4()}`;
}

/**
 * @param client - Client id of an entry.
 * @param actor - Actor.
 * @returns Whether the entry is a change made on the actor's behalf.
 */
export function madeFor(client: string, actor: string): boolean {
  return client.startsWith(`${PREFIX}${encodeURIComponent(actor)}:`);
}

/**
 * @param client - Client id from a hello.
 * @returns Whether it is reserved for changes made on a member's behalf.
 */
export function isReservedClient(client: string): boolean {
  return client.startsWith(PREFIX);
}
