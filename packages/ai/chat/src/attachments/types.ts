import type { QuireDocumentToolImage } from "@quirekit/ai-runtime";

/**
 * @param pages - Ordered, one-based pages of a single local file.
 * @param overview - Group four pages per image in reading order.
 * @param signal - Lifetime of this request.
 * @returns Only the requested images, without the original file.
 */
export type AiChatPageRenderer = ((pages: readonly number[], overview: boolean, signal: AbortSignal) => Promise<readonly QuireDocumentToolImage[]>) & {
  /** This renderer validates physical page numbers separately from semantic text sections. */
  readonly physicalPages?: true;
};

/** One section, sheet, slide or page extracted locally with no embedded files or scripts. */
export interface AiChatFilePart {
  /** Human-readable title shown in the index. */
  readonly name: string;
  /** Plain text, one logical row or paragraph per line. */
  readonly text: string;
}

/** A file the person added to a request, read in the browser before it is sent. */
export interface AiChatAttachment {
  /** Original local document. Live only unless the person enables retention. */
  readonly original?: File | undefined;
  /** Keep an original locally for visual reading after reopening this conversation. */
  readonly retained?: boolean | undefined;
  /** Local content fingerprint. Never sent to the model. */
  readonly fingerprint?: string | undefined;
  /** Cached extraction format, including any custom parser version. */
  readonly parserKey?: string | undefined;
  /** Stable identity within the conversation. */
  readonly id: string;
  /** File name as the person chose it. */
  readonly name: string;
  /** Media type of the file; inferred from the extension when the browser reports none. */
  readonly mediaType: string;
  /** Size of the original file in bytes. */
  readonly size: number;
  /** How a model can inspect the file. */
  readonly kind: "image" | "text" | "document";
  /** Local sections, addressed by a one-based part number. */
  readonly parts?: readonly AiChatFilePart[] | undefined;
  /** In-memory renderer for this file. Deliberately omitted from stored conversations. */
  readonly renderPages?: AiChatPageRenderer | undefined;
  /** There is no readable text layer. Reattach after storage restores only the page index. */
  readonly visualOnly?: boolean | undefined;
  /** Image bytes as base64 without a `data:` prefix, or the file's text. */
  readonly data: string;
  /** Whether the text was cut to the length a request carries. */
  readonly truncated?: boolean | undefined;
}

/** Why a file was not added. */
export type AiChatAttachmentRejection = "unsupported" | "too-large" | "too-many" | "unreadable" | "total-size" | "duplicate" | "not-approved";

/** Result of reading the files the person picked, pasted or dropped. */
export interface AiChatAttachmentReadResult {
  /** Files read and ready to send. */
  readonly accepted: readonly AiChatAttachment[];
  /** Files that were refused, with the reason. */
  readonly rejected: readonly { readonly name: string; readonly reason: AiChatAttachmentRejection }[];
}

/** Numeric bytes or a binary size written for host configuration. */
export type AiChatFileSize = number | `${number}${"KB" | "MB" | "GB"}`;

/** Shared admission limits. A model override can only narrow the host policy. */
export interface AiChatAttachmentLimits {
  /** Allowed extensions, media types or media families such as image/*. */
  readonly accept?: readonly string[];
  /** Upper bound on submitted files. */
  readonly maxFiles?: number;
  /** Single file byte limit. Defaults to 5 MiB for images, 2 for text and 20 for documents. */
  readonly maxFileSize?: AiChatFileSize;
  /** Total bytes of the selected originals. */
  readonly maxTotalSize?: AiChatFileSize;
  /** Largest image edge after local resizing. */
  readonly maxImageDimension?: number;
  /** Preferred format for a local conversion before sending an image. */
  readonly imageFormat?: "image/png" | "image/jpeg";
  /** Optional bound on the text portion of initial attachment previews. */
  readonly previewChars?: number;
}

/** A custom extraction service must return ordered text, never executable content. */
export interface AiChatAttachmentParser {
  /** Extensions or media types this parser recognizes. */
  readonly accept: readonly string[];
  /** Stable name and version for reusing results across uploads. */
  readonly cacheKey?: string;
  /** Remote parsers require the host approval callback on each new extraction. */
  readonly remote?: boolean;
  /** @param file - Selected original. @param signal - Lifetime. @returns Ordered sections. */
  parse(file: File, signal: AbortSignal): Promise<readonly AiChatFilePart[]>;
}

/** Attachment handling owned by a single workspace. */
export interface AiChatAttachmentOptions extends AiChatAttachmentLimits {
  /** Locally hosted OCR provider. Set false to suppress native fallback as well. */
  readonly localOcr?: AiChatOcrEngine | false;
  /** Limits keyed by the selected chat model id. */
  readonly models?: Readonly<Record<string, AiChatAttachmentLimits>>;
  /** Custom formats and explicit overrides for built-in readers. */
  readonly parsers?: readonly AiChatAttachmentParser[];
  /** @param file - Original about to leave the device. @param signal - Draft lifetime. @returns Explicit consent. */
  readonly allowRemote?: (file: File, signal: AbortSignal) => Promise<boolean>;
  /** Restrict access to explicitly reattached files instead of successful turns in the same conversation. */
  readonly reuse?: "conversation" | "explicit";
  /** Host-supplied page renderer, consulted before the editor's default. */
  readonly renderer?: (file: File) => AiChatPageRenderer | undefined;
  /** Local recognition for pages lacking text or a standalone image sent to a text model. */
  readonly ocr?: (image: Blob, signal: AbortSignal) => Promise<string>;
  /** Optional local vector encoder. The chat batches and ranks sections when rank is omitted. */
  readonly embed?: (texts: readonly string[], signal: AbortSignal) => Promise<readonly ArrayLike<number>[]>;
  /** Optional local semantic ranking. Return zero-based section positions in descending relevance order. */
  readonly rank?: (query: string, sections: readonly AiChatFilePart[], signal: AbortSignal) => Promise<readonly number[]>;
}

/** Temporary state for one selection, never persisted into a conversation. */
export interface AiChatAttachmentSelection {
  /** Host limits and services. */
  readonly options?: AiChatAttachmentOptions | undefined;
  /** Model id at selection. */
  readonly model?: string | undefined;
  /** Files already in this draft. */
  readonly existing?: readonly AiChatAttachment[];
  /** Same-conversation results eligible for reuse. */
  readonly cache?: readonly AiChatAttachment[];
  /** Cancel work on conversation switch. */
  readonly signal?: AbortSignal;
  /** Progress across the selection. */
  readonly progress?: (current: number, total: number) => void;
}

/** Local OCR bridge. The application owns worker paths and language packs. */
export interface AiChatOcrEngine {
  /** @param image - Encoded raster. @param signal - Recognition lifetime. @returns Regions in reading order. */
  recognize(image: { width: number; height: number; bytes: Uint8Array; mediaType: "image/png" | "image/jpeg" },
    signal: AbortSignal): Promise<{ regions: readonly { text: string }[] }>;
}

/** What actually reached a turn through one read-only reference tool. */
export interface AiChatEvidence {
  /** Stable attachment ID within this conversation. */
  readonly fileId: string;
  /** Local display name. */
  readonly name: string;
  /** Type of result. Only body reads advance text coverage. */
  readonly kind: "body" | "match" | "range" | "picture" | "index" | "coverage";
  /** One-based section, worksheet or physical page for a picture. */
  readonly part: number;
  /** First source line, if present. */
  readonly from?: number | undefined;
  /** Last source line. */
  readonly to?: number | undefined;
  /** Worksheet selection. */
  readonly range?: string | undefined;
  /** Total number of sections, excluding physical page pictures. */
  readonly total?: number | undefined;
  /** Number verified in full by text reads. */
  readonly complete?: number | undefined;
  /** Next missing sections, in document order. */
  readonly missing?: readonly number[] | undefined;
}
