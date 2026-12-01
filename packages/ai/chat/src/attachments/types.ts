/** A file the person added to a request, read in the browser before it is sent. */
export interface AiChatAttachment {
  /** Stable identity within the conversation. */
  readonly id: string;
  /** File name as the person chose it. */
  readonly name: string;
  /** Media type of the file; inferred from the extension when the browser reports none. */
  readonly mediaType: string;
  /** Size of the original file in bytes. */
  readonly size: number;
  /** How the model reads it: an image it looks at, or text read into the request. */
  readonly kind: "image" | "text";
  /** Image bytes as base64 without a `data:` prefix, or the file's text. */
  readonly data: string;
  /** Whether the text was cut to the length a request carries. */
  readonly truncated?: boolean | undefined;
}

/** Why a file was not added. */
export type AiChatAttachmentRejection = "unsupported" | "too-large" | "too-many" | "unreadable";

/** Result of reading the files the person picked, pasted or dropped. */
export interface AiChatAttachmentReadResult {
  /** Files read and ready to send. */
  readonly accepted: readonly AiChatAttachment[];
  /** Files that were refused, with the reason. */
  readonly rejected: readonly { readonly name: string; readonly reason: AiChatAttachmentRejection }[];
}
