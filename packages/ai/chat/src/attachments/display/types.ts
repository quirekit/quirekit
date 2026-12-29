import type { AiChatAttachment } from "../types";

/** User choices available for one previously sent conversation file. */
export type ConversationFileAction = "preview" | "attach" | "retain" | "forget" | "reparse" | "remove" | "insert";

/** An immutable cursor over a local attachment's extracted text or page image. */
export interface AttachmentCursor {
  /** File offered by the current conversation or draft. */
  readonly file: AiChatAttachment;
  /** Zero-based selected part. */
  readonly part: number;
  /** UTF-16 position of the visible range. */
  readonly offset: number;
  /** Previous chunk starts in this part, including a direct citation's offset. */
  readonly positions: readonly number[];
  /** One-based requested page image, when explicitly chosen. */
  readonly picture: number | undefined;
}
