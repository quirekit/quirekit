import type { EditorState, Transaction } from "@quirekit/pm-state";
import type { EditorHost } from "../client/types";

/** A light member's editor stand-in: an `EditorState` with the server's plugins and no view. */
export interface StateHost extends EditorHost {
  /** @param transaction - Local edit to apply, as an editor would; the client captures it. */
  edit(transaction: Transaction): void;
  /** @returns Current state. */
  getState(): EditorState;
}
