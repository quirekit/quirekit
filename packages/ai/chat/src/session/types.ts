import type { AiChatAuthorizationMode, AiChatModelDescriptor, AiChatQueuedRequest, AiChatSnapshot } from "../types";
import type { createDraftSelection } from "./selection";

/** Execution facts fixed when the user accepts a new turn. */
export interface ChatTurnInput extends AiChatQueuedRequest {
  /** Model selected at acceptance. */
  readonly model: AiChatModelDescriptor;
  /** Effective write policy at acceptance. */
  readonly authorizationMode: AiChatAuthorizationMode;
}

/** One captured target owned by the queue until dispatch or withdrawal. */
export interface QueuedChatTurn extends ChatTurnInput {
  /** Live, mapped target owned by this document SDK. */
  readonly requestId: string;
}

/** Mutable controller internals; framework adapters receive only snapshots. */
export interface ChatState {
  /** Conversation-owned presentation of the document's live selection. */
  readonly selection: ReturnType<typeof createDraftSelection> | undefined;
  /** Immutable published value. */
  snapshot: AiChatSnapshot;
  /** Active turn cancellation and identity. */
  active: { controller: AbortController; messageId: string; settled: Promise<void> } | undefined;
  /** FIFO of accepted turns, including private target handles. */
  readonly queue: Map<string, QueuedChatTurn>;
  /** Prevents dispatch while the conversation is being replaced. */
  resetting: boolean;
  /** Final teardown prevents late events and new submissions. */
  destroyed: boolean;
  /** Snapshot listeners owned by mounted consumers. */
  readonly listeners: Set<(snapshot: AiChatSnapshot) => void>;
}
