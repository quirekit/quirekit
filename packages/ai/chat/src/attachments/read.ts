import { v4 as uuidv4 } from "uuid";
import { recognizeMissing } from "./session";
import { attachmentIssue, fileIdentity, matches, policy } from "./policy";
import type { AiChatAttachment, AiChatAttachmentParser, AiChatAttachmentReadResult, AiChatAttachmentSelection, AiChatFilePart, AiChatPageRenderer } from "./types";
export { aiChatAttachmentLimit } from "./policy";

const parserIds = new WeakMap<AiChatAttachmentParser, string>();
const documents = /\.(?:docx|pptx|xlsx|ofd|pdf)$/iu;
const imageTypes = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
const textExtensions = /\.(?:txt|md|markdown|csv|tsv|json|jsonl|xml|html?|ya?ml|toml|ini|log|css|scss|less|js|mjs|cjs|ts|tsx|jsx|vue|py|rb|go|rs|java|kt|swift|c|h|cpp|hpp|cs|php|sh|sql|tex|srt|vtt)$/iu;
const textTypes = /^(?:text\/|application\/(?:json|xml|x-yaml|yaml|toml|javascript|typescript|x-sh|sql)\b)/u;
const extensionTypes: Readonly<Record<string, string>> = {
  md: "text/markdown", markdown: "text/markdown", csv: "text/csv", tsv: "text/tab-separated-values", json: "application/json",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", pdf: "application/pdf", ofd: "application/ofd",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation"
};

/**
 * @param file - File the person added.
 * @returns How the model can read it, or undefined when it cannot.
 */
export function aiChatAttachmentKind(file: Pick<File, "name" | "type">): AiChatAttachment["kind"] | undefined {
  const type = mediaTypeOf(file);
  if (documents.test(file.name)) return "document";
  if (imageTypes.has(type)) return "image";
  if (textTypes.test(type) || textExtensions.test(file.name)) return "text";
  return undefined;
}

/** @param parser - Parser, possibly unversioned. @returns Reuse key scoped to the parser instance by default. */
function parserId(parser: AiChatAttachmentParser): string {
  const key = parser.cacheKey || parserIds.get(parser) || uuidv4();
  parserIds.set(parser, key);
  return key;
}

/**
 * @param file - Local original.
 * @param raw - File bytes.
 * @param parser - Matching host reader.
 * @param signal - Cancellation of the file selection.
 * @returns Only serializable, normalized section names and text.
 */
async function extract(file: File, raw: Uint8Array, parser: AiChatAttachmentParser | undefined, signal: AbortSignal) {
  const parts = parser ? await parser.parse(file, signal)
    : /\.pdf$/iu.test(file.name) ? await (await import("./pdf")).readPdf(raw, signal)
    : (await import("./office")).readOffice(raw, file.name);
  if (parts.length > 10000) throw new RangeError();
  return parts.map(({ name, text }) => {
    if (typeof name !== "string" || typeof text !== "string") throw new Error("Expected text sections");
    return { name: name.slice(0, 256), text };
  });
}

/**
 * @param files - Selected originals in order.
 * @param existing - Number of previous attachments, for legacy callers.
 * @param renderer - Host-specific fallback for local pictures.
 * @param selection - Current policy, cached results and cancellation.
 * @returns Accepted files and user-safe reasons for rejection.
 */
export async function readAiChatAttachments(files: readonly File[], existing = 0, renderer?: (file: File) => AiChatPageRenderer | undefined,
  selection: AiChatAttachmentSelection = {}): Promise<AiChatAttachmentReadResult> {
  const options = policy(selection.options);
  const { signal = new AbortController().signal, existing: prior = [] } = selection;
  const accepted: AiChatAttachment[] = [];
  const rejected: AiChatAttachmentReadResult["rejected"][number][] = [];
  const cache = new Map(selection.cache?.map(item => [fileIdentity(item), item]));
  const seen = new Set(prior.map(fileIdentity));
  signal.throwIfAborted();
  for (const [index, file] of files.entries()) {
    signal.throwIfAborted();
    selection.progress?.(index + 1, files.length);
    const mediaType = mediaTypeOf(file);
    const parser = options.parsers?.find(item => matches(item.accept, file.name, mediaType));
    const kind = parser ? "document" : aiChatAttachmentKind(file);
    const name = file.name;
    if (!kind) { rejected.push({ name, reason: "unsupported" }); continue; }
    const metadata = { name, mediaType, size: file.size, kind };
    const reason = attachmentIssue([...prior, ...accepted, metadata], options, selection.model, Math.max(0, existing - prior.length));
    if (reason) { rejected.push({ name, reason }); continue; }
    try {
      const buffer = await file.arrayBuffer();
      const fingerprint = globalThis.crypto?.subtle ? base64(new Uint8Array(await crypto.subtle.digest("SHA-256", buffer))) : undefined;
      signal.throwIfAborted();
      const base = { ...metadata, id: `attachment-${uuidv4()}`, data: "", ...(fingerprint ? { fingerprint } : {}),
        ...(parser ? { parserKey: parserId(parser) } : {}) };
      const key = fileIdentity(base);
      if (seen.has(key)) { rejected.push({ name, reason: "duplicate" }); continue; }
      const cached = cache.get(key);
      const raw = new Uint8Array(buffer);
      if (kind === "document") {
        if (!cached?.parts && parser?.remote && !await options.allowRemote?.(file, signal)) {
          rejected.push({ name, reason: "not-approved" });
          continue;
        }
        signal.throwIfAborted();
        const parts: readonly AiChatFilePart[] = cached?.parts ?? await extract(file, raw, parser, signal);
        signal.throwIfAborted();
        if (parts.reduce((total, part) => total + part.text.length, 0) > 2 * 1024 ** 2) throw new RangeError();
        const visualOnly = !parts.some(part => part.text.trim());
        const renderPages = options.renderer?.(file) ?? (parser ? undefined : renderer?.(file) ??
          (/\.pdf$/iu.test(name) && typeof document !== "undefined" ? (await import("./pdf")).pdfRenderer(file) : undefined));
        if ((!parts.length && !renderPages?.physicalPages) || (visualOnly && !renderPages)) throw new Error("No readable content.");
        const attachment: AiChatAttachment = { ...base, parts, ...(visualOnly ? { visualOnly } : {}) };
        // Only the live attachment can reach the local original. Restored text can be read independently.
        if (renderPages) Object.defineProperty(attachment, "renderPages", { value: renderPages });
        const ready = await recognizeMissing(attachment, options, signal);
        Object.defineProperty(ready, "original", { value: file });
        accepted.push(ready);
      } else {
        const data = cached?.data ?? (kind === "image" ? base64(raw) : new TextDecoder().decode(raw));
        accepted.push({ ...base, data });
      }
      seen.add(key);
    } catch (error) {
      signal.throwIfAborted();
      rejected.push({ name, reason: error instanceof RangeError ? "too-large" : "unreadable" });
    }
  }
  signal.throwIfAborted();
  return { accepted, rejected };
}

/** @param attachment - Image attachment. @returns A URL that shows it. */
export function aiChatAttachmentUrl(attachment: AiChatAttachment): string | undefined {
  return attachment.kind === "image" ? `data:${attachment.mediaType};base64,${attachment.data}` : undefined;
}

/** @param file - File. @returns Its media type, from the extension when the browser reports none. */
function mediaTypeOf(file: Pick<File, "name" | "type">): string {
  if (file.type && file.type !== "application/octet-stream") return file.type.toLowerCase();
  const extension = /\.([a-z0-9]+)$/iu.exec(file.name)?.[1]?.toLowerCase();
  return (extension && extensionTypes[extension]) ?? (extension && textExtensions.test(file.name) ? "text/plain" : "application/octet-stream");
}

/** @param bytes - File bytes. @returns Base64 text, built in chunks so large images do not overflow the call stack. */
export function base64(bytes: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return btoa(binary);
}
