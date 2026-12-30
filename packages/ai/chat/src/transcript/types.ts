import type { AiChatAttachment, AiChatEvidence } from "../attachments/types";
import type { AiChatReference } from "../document/types";
import type { AiChatWorkspaceOptions } from "../types";

/** What the conversation can offer on its messages, as the host and responder support it. */
export interface ChatMessageOffers {
  /** One host-owned draft action, attached only to its originating operation. */
  readonly resultOperation?: string | undefined;
  /** The workspace accepts a recovery draft. */
  readonly resume?: boolean;
  /** Another model can be chosen. */
  readonly switchModel?: boolean | undefined;
  /** The conversation can be compacted. */
  readonly compact?: boolean | undefined;
  /** A stored conversation can be branched from an answer. */
  readonly branch?: boolean | undefined;
  /** How the host's own tools read. */
  readonly tools?: AiChatWorkspaceOptions["tools"];
  /** The host supplies an answer detail renderer. */
  readonly detailRenderer?: boolean | undefined;
}

/** The composer owns focus, file validation and any model-selection popup. */
export interface ChatMessageComposer {
  /** Restore an interrupted or previous turn without submitting it.
   * @param text - Suggested text to append to the draft.
   * @param attachments - Original files subject to the current model's limits.
   * @param references - Document mentions retained with the original prompt.
   */
  addToDraft(text: string, attachments?: readonly AiChatAttachment[], references?: readonly AiChatReference[]): void;
  /** Request context compaction from the session. */
  compact(): void;
  /** Offer a different model after restoring the draft. */
  openModelMenu(): void;
}

/** Files read during one answer, retained independently of any live file picker. */
export interface ChatSourceLog {
  /** Verified reads for the answer. */
  readonly evidence: readonly AiChatEvidence[];
  /** Answer to resume when some sections were missed. */
  readonly messageId: string;
  /** A live response can still read additional sections. */
  readonly pending?: boolean | undefined;
}
