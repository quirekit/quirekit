import type { Node } from "@quirekit/pm-model";
import { EditorState, type Plugin, type Transaction } from "@quirekit/pm-state";
import type { StateHost } from "./types";

/**
 * Hosts a protocol client on a bare `EditorState` (phase L): the same document
 * plugins run as on the server, nothing renders, so dozens of members fit in
 * one process for load tests. The client's own transactions are applied the
 * same way as local edits; after `edit`, the caller captures the transaction.
 *
 * @param doc - Starting document, equal to the room's.
 * @param plugins - Document plugins, typically the room runtime's.
 * @returns Host; pass it to `new LinearClient(host, id)`, then `edit` and `client.capture` for local changes.
 */
export function createStateHost(doc: Node, plugins: readonly Plugin[]): StateHost {
  let state = EditorState.create({ doc, plugins: [...plugins] });
  return {
    getState: () => state,
    dispatch: (transaction) => { state = state.apply(transaction); },
    admits: (transaction) => state.filterTransaction(transaction),
    edit: (transaction) => { state = state.apply(transaction); }
  };
}
