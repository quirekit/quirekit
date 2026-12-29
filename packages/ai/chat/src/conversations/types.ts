import type { AiChatRestoredConversation, AiChatThinkingLevel } from "../types";

/** What a conversation list shows of one stored conversation. */
export interface AiChatConversationSummary {
  /** Conversation identity, the same as the snapshot's `conversationId`. */
  readonly id: string;
  /** Document the conversation belongs to, as the host names it. */
  readonly documentKey: string;
  /** Title people see; the first request until renamed. */
  readonly title: string;
  /** Whether the conversation stays at the top of the list. */
  readonly pinned: boolean;
  /** Creation time in milliseconds since the Unix epoch. */
  readonly createdAt: number;
  /** Time of the last saved change in milliseconds since the Unix epoch. */
  readonly updatedAt: number;
  /** Conversation this one was branched from, when it was. */
  readonly branchOf?: string | undefined;
}

/** One stored conversation: what people saw and the identity of the model's own transcript. */
export interface AiChatConversationRecord extends AiChatConversationSummary {
  /** Native harness session that continues the model's memory; absent before the first answer. */
  readonly sessionId?: string | undefined;
  /** Model the conversation last used. */
  readonly modelId?: string | undefined;
  /** Thinking level the conversation last used. */
  readonly thinkingLevel?: AiChatThinkingLevel | undefined;
  /** Context the latest answer used. */
  readonly context?: AiChatContextUsage | undefined;
  /** Displayed messages, reviews and document events. */
  readonly conversation: AiChatRestoredConversation;
}

/** Host storage of conversations. QuireKit defines the data; the host decides where it lives. */
export interface AiChatConversationLibrary {
  /** @param documentKey - Document. @returns Its conversations, in any order. */
  list(documentKey: string): Promise<readonly AiChatConversationSummary[]>;
  /** @param id - Conversation. @returns The stored conversation, or null when missing. */
  get(id: string): Promise<AiChatConversationRecord | null>;
  /** @param record - Conversation to create or replace. */
  put(record: AiChatConversationRecord): Promise<void>;
  /** @param id - Conversation to delete; a missing one is ignored. */
  remove(id: string): Promise<void>;
}

/** Context a conversation may use: a number of tokens, or everything the model accepts. */
export type AiChatContextLimit = number | "model";

/** One compaction of the conversation. The messages people see never change; only what the model reads does. */
export interface AiChatCompaction {
  /** Stable identity through all states. */
  readonly id: string;
  /** Current state. What the model reads is unchanged unless it completed. */
  readonly status: "running" | "completed" | "stopped" | "failed";
  /** Start in milliseconds since the Unix epoch. */
  readonly startedAt: number;
  /** End in milliseconds since the Unix epoch. */
  readonly endedAt?: number | undefined;
  /** Context in use before, in tokens. */
  readonly before?: number | undefined;
  /** Estimated context in use afterwards, in tokens. */
  readonly after?: number | undefined;
  /** Summary the model continues from. */
  readonly summary?: string | undefined;
  /** Earlier requests kept in the person's own words, oldest first. */
  readonly requests?: readonly string[] | undefined;
  /** Plan of the unfinished task, when it was carried over. */
  readonly plan?: {
    /** Finished steps, in order. */
    readonly done: readonly string[];
    /** Steps still to do, in order. */
    readonly remaining: readonly string[];
  } | undefined;
}

/** How much of the model's context window the conversation uses. */
export interface AiChatContextUsage {
  /** Active size, estimated until a fresh measurement follows compaction. */
  readonly tokens: number;
  /** The model's context window in tokens. */
  readonly window: number;
  /** Automatic compaction boundary in tokens when the responder exposes it. */
  readonly compactAt?: number | undefined;
  /** Whether this size was estimated after compaction. */
  readonly estimated?: boolean | undefined;
}

/** Conversations shown under one heading of the switcher. */
export interface ConversationGroup {
  /** Group identity. */
  readonly id: "pinned" | "today" | "earlier";
  /** Conversations in display order. */
  readonly items: readonly AiChatConversationSummary[];
}
