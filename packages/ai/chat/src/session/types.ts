import type { AiChatAttachment } from "../attachments/types";
import type { AiChatController, AiChatAuthorizationMode, AiChatModelDescriptor, AiChatQueuedRequest, AiChatSnapshot, AiChatThinkingLevel } from "../types";
import type { createDraftSelection } from "./selection";

/** Execution facts fixed when the user accepts a new turn. */
export interface ChatTurnInput extends AiChatQueuedRequest {
  /** Model selected at acceptance. */
  readonly model: AiChatModelDescriptor;
  /** What the model reads instead of the prompt, such as expanded slash commands. */
  readonly modelPrompt?: string | undefined;
  /** Images and files sent with the request. */
  readonly attachments?: readonly AiChatAttachment[] | undefined;
  /** Thinking level selected at acceptance. */
  readonly thinkingLevel?: AiChatThinkingLevel | undefined;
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
  /** Active turn cancellation, identity and latest write outcome. */
  active: {
    /** Cancels this responder and its document operations. */
    controller: AbortController;
    /** Message that owns this turn's document events. */
    messageId: string;
    /** Waits for the responder and document operations to settle. */
    settled: Promise<void>;
    /** A reviewed write expired and no subsequent write has committed. */
    previewExpired: boolean;
    /** Live helper cancellations, scoped to this answer only. */
    helperStops?: Map<string, () => void>;
    /** Handler is released on answer, cancellation or expiry. */
    answer?: AiChatController["answerQuestion"] | undefined;
  } | undefined;
  /** Compaction the person asked for, separate from a turn so its queue and draft stay available. */
  compacting?: {
    /** Cancels the summary request. */
    controller: AbortController;
    /** Waits until the conversation can be used or replaced. */
    settled: Promise<unknown>;
  } | undefined;
  /** FIFO of accepted turns, including private target handles. */
  readonly queue: Map<string, QueuedChatTurn>;
  /** Prevents dispatch while the conversation is being replaced. */
  resetting: boolean;
  /** Final teardown prevents late events and new submissions. */
  destroyed: boolean;
  /** Snapshot listeners owned by mounted consumers. */
  readonly listeners: Set<(snapshot: AiChatSnapshot) => void>;
  /** Persist new task boundaries without writing individual streaming deltas. */
  milestone?: (() => void) | undefined;
  /** Runs after every turn settles, such as saving the stored conversation. */
  onTurnSettled?: (() => void) | undefined;
}
