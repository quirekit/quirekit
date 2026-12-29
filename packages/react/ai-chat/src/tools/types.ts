import type { AiChatAttachment, AiChatController, AiChatLocale, AiChatSnapshot, AttachmentCursor } from "@quirekit/ai-chat/session";

/** Current menu action or local attachment being read. */
export type ChatDialog = "preferences" | "usage" | "files" | AttachmentCursor;

/** One mounted document conversation. */
export interface ChatToolScope {
  /** Document and model authority. */
  controller: AiChatController;
  /** Current draft and conversation. */
  state: AiChatSnapshot;
  /** Workspace language. */
  locale: AiChatLocale;
}

/** Visible dialog for the selected conversation. */
export interface ChatToolProps extends ChatToolScope {
  /** Requested operation. */
  dialog: ChatDialog;
  /** Return to the conversation. */
  close(): void;
  /** Run a local, explicit compaction. */
  compact(): void;
  /** @param file - Selected item to append to this draft only. */
  attach(file: AiChatAttachment): void;
  /** @param cursor - Page or section selected within this attachment. */
  move(cursor: AttachmentCursor): void;
  /** @param id - Item identifier from this draft or its messages. */
  preview(id: string): void;
}
