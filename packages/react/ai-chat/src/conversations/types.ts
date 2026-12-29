import type { AiChatController, AiChatConversationSummary, AiChatLocale } from "@quirekit/ai-chat/session";

/** The directory of one host-owned document. */
export interface ConversationDirectoryProps {
  /** Current document session. */
  controller: AiChatController;
  /** Ordered conversations visible to this controller. */
  items: readonly AiChatConversationSummary[];
  /** Current conversation identity. */
  current: string;
  /** Block changes to the current session while it is opening. */
  pending: boolean;
  /** Active workspace language. */
  locale: AiChatLocale;
}
