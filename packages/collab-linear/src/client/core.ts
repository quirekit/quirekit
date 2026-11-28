import type { Node } from "@quirekit/pm-model";
import type { AcceptedHistory } from "./positions/history";
import type { PendingQueue } from "./pending/queue";
import type { ClientFailure, DiscardedWork, EditorHost } from "./types";
import type { ConfirmedDocument } from "./recovery/withdraw";

/** Counters a client keeps for tests and measurement. */
export interface ClientCounters {
  /** Remote changes applied. */
  remote: number;
  /** Remote changes that needed a whole-content replacement. */
  inexact: number;
  /** Own submissions rejected. */
  rejected: number;
  /** Changes dropped on their own. */
  withdrawn: number;
  /** Resets to the authority document. */
  resets: number;
  /** Binding transactions the editor refused. */
  refused: number;
  /** Projections that drifted and were corrected. */
  corrected: number;
  /** Own confirmed changes that did not equal the local change. */
  mismatched: number;
  /** Changes local plugins appended to the binding's own transactions. */
  followUps: number;
}

/** State shared by the client's protocol entry points and its recovery steps. */
export interface ClientCore {
  /** Editor access. */
  readonly host: EditorHost;
  /** Id the host gave the client; ids after resets derive from it. */
  readonly rootId: string;
  /** Current client id: a new idempotency scope after every reset. */
  id: string;
  /** Whether a reset waits for the authority's document: nothing is captured, submitted or integrated. */
  resetting: boolean;
  /** Unconfirmed changes. */
  readonly pending: PendingQueue;
  /** Authority document at the confirmed version. */
  readonly confirmed: ConfirmedDocument;
  /** Recent accepted changes, for positions. */
  readonly history: AcceptedHistory;
  /** Counters. */
  readonly counters: ClientCounters;
  /** Confirmed authority version. */
  version: number;
  /** Editor document as of the last capture or binding transaction. */
  shadow: Node;
  /** Whether a binding transaction is being dispatched. */
  applying: boolean;
  /** Whether the client stopped following the room. */
  stopped: boolean;
  /** Why it stopped. */
  failure: ClientFailure | null;
  /** The last plugin follow-up and how many identical ones came in a row. */
  repeatedFollowUp: { readonly key: string; readonly count: number } | null;
  /** Whether the expected document still needs checking once the backlog shrinks. */
  unsettled: boolean;
  /** Whether work was captured while the check was deferred, so the projection it was made on is unverified. */
  capturedUnsettled: boolean;
  /** When the expected document was last checked, in host time. */
  lastSettled: number;
  /** Work the last reset dropped. */
  lastDiscarded: DiscardedWork | null;
}
