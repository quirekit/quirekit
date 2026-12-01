import { v4 as uuidv4 } from "uuid";
import type { AiChatAttachment, AiChatAttachmentReadResult } from "./types";

/** Attachments one request may carry. */
export const aiChatAttachmentLimit = 8;
/** Largest image a request sends, in bytes; providers refuse larger ones. */
const imageBytes = 5 * 1024 * 1024;
/** Largest text file read, in bytes. */
const textBytes = 2 * 1024 * 1024;
/** Characters of one text file a request carries. */
const textCharacters = 200_000;
const imageTypes = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
const textExtensions = /\.(?:txt|md|markdown|csv|tsv|json|jsonl|xml|html?|ya?ml|toml|ini|log|css|scss|less|js|mjs|cjs|ts|tsx|jsx|vue|py|rb|go|rs|java|kt|swift|c|h|cpp|hpp|cs|php|sh|sql|tex|srt|vtt)$/iu;
const textTypes = /^(?:text\/|application\/(?:json|xml|x-yaml|yaml|toml|javascript|typescript|x-sh|sql)\b)/u;
const extensionTypes: Readonly<Record<string, string>> = { md: "text/markdown", markdown: "text/markdown", csv: "text/csv", json: "application/json", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp" };

/**
 * @param file - File the person added.
 * @returns How the model can read it, or undefined when it cannot.
 */
export function aiChatAttachmentKind(file: Pick<File, "name" | "type">): AiChatAttachment["kind"] | undefined {
  const type = mediaTypeOf(file);
  if (imageTypes.has(type)) return "image";
  if (textTypes.test(type) || textExtensions.test(file.name)) return "text";
  return undefined;
}

/**
 * Reads picked, pasted or dropped files into attachments, refusing those a request cannot carry.
 * @param files - Files in the order they were added.
 * @param existing - Attachments already in the draft, counted against the limit.
 * @returns Read attachments and refused files.
 */
export async function readAiChatAttachments(files: readonly File[], existing = 0): Promise<AiChatAttachmentReadResult> {
  const accepted: AiChatAttachment[] = [];
  const rejected: { name: string; reason: "unsupported" | "too-large" | "too-many" | "unreadable" }[] = [];
  for (const file of files) {
    const kind = aiChatAttachmentKind(file);
    if (kind === undefined) { rejected.push({ name: file.name, reason: "unsupported" }); continue; }
    if (existing + accepted.length >= aiChatAttachmentLimit) { rejected.push({ name: file.name, reason: "too-many" }); continue; }
    if (file.size > (kind === "image" ? imageBytes : textBytes)) { rejected.push({ name: file.name, reason: "too-large" }); continue; }
    try {
      const base = { id: `attachment-${uuidv4()}`, name: file.name, mediaType: mediaTypeOf(file), size: file.size };
      if (kind === "image") accepted.push({ ...base, kind, data: base64(new Uint8Array(await file.arrayBuffer())) });
      else {
        const text = await file.text();
        accepted.push({ ...base, kind, data: text.slice(0, textCharacters), ...(text.length > textCharacters ? { truncated: true } : {}) });
      }
    } catch { rejected.push({ name: file.name, reason: "unreadable" }); }
  }
  return { accepted, rejected };
}

/** @param attachment - Image attachment. @returns A URL that shows it. */
export function aiChatAttachmentUrl(attachment: AiChatAttachment): string | undefined {
  return attachment.kind === "image" ? `data:${attachment.mediaType};base64,${attachment.data}` : undefined;
}

/** @param file - File. @returns Its media type, from the extension when the browser reports none. */
function mediaTypeOf(file: Pick<File, "name" | "type">): string {
  if (file.type) return file.type;
  const extension = /\.([a-z0-9]+)$/iu.exec(file.name)?.[1]?.toLowerCase();
  return (extension && extensionTypes[extension]) ?? (extension && textExtensions.test(file.name) ? "text/plain" : "application/octet-stream");
}

/** @param bytes - File bytes. @returns Base64 text, built in chunks so large images do not overflow the call stack. */
function base64(bytes: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return btoa(binary);
}
