import type { Transaction } from "@quirekit/pm-state";
import { v4 as uuidv4 } from "uuid";
import type { ActivityHint } from "./types";

/**
 * The default record hint of a captured transaction (11.2): the input class
 * from the editor's `uiEvent` (paste, cut, drop) or from undo history, typing
 * otherwise. Commands that know their record kind return their own hint instead.
 *
 * @param transaction - Captured transaction.
 * @param history - Whether it came from undo (`"undo"`) or redo (`"redo"`), as the host's history tells.
 * @param undoes - Operation id the undo or redo reverses, when the host keeps it.
 * @returns Hint with a new operation id.
 */
export function defaultActivity(transaction: Transaction, history?: "undo" | "redo", undoes?: string): ActivityHint {
  const event = transaction.getMeta("uiEvent") as unknown;
  const input = history ?? (event === "paste" || event === "cut" || event === "drop" ? event : "typing");
  return { operation: uuidv4(), input, occurredAt: transaction.time, ...(undoes === undefined ? {} : { undoes }) };
}
