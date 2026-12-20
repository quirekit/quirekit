import { createAiChatOcr, deviceOcr } from "./ocr";
import type { AiChatAttachment, AiChatAttachmentLimits, AiChatAttachmentOptions, AiChatAttachmentRejection, AiChatFileSize } from "./types";

export const aiChatAttachmentLimit = 8;
const defaults = { image: 5, text: 2, document: 20 };
const builtins = [".docx", ".pptx", ".xlsx", ".pdf", ".ofd", "image/png", "image/jpeg", "image/gif", "image/webp", "text/*",
  ".md", ".markdown", ".csv", ".tsv", ".json", ".jsonl", ".xml", ".html", ".yaml", ".yml", ".log", ".js", ".ts", ".py"];

/** @param value - Boolean enablement or options. @returns Active policy. */
export function policy(value: boolean | AiChatAttachmentOptions | undefined): AiChatAttachmentOptions {
  const config = typeof value === "object" ? value : {};
  if (value === false || config.ocr || config.localOcr === false) return config;
  const ocr = config.localOcr ? createAiChatOcr(config.localOcr) : deviceOcr();
  return ocr ? { ...config, ocr } : config;
}

/** @param limit - Configured maximum. @returns Non-negative whole bytes. Invalid limits fail closed. */
function bytes(limit?: AiChatFileSize): number {
  if (limit === undefined) return Infinity;
  if (typeof limit === "number") return Number.isSafeInteger(limit) && limit >= 0 ? limit : 0;
  const match = /^(\d+(?:\.\d+)?)(KB|MB|GB)$/u.exec(limit);
  return match ? Math.floor(Number(match[1]) * 1024 ** ["", "KB", "MB", "GB"].indexOf(match[2]!)) : 0;
}

/** @param options - Workspace limits. @param model - Current model id. @returns Additional model restrictions. */
export function modelLimits(options: AiChatAttachmentOptions, model?: string): AiChatAttachmentLimits {
  return model && options.models && Object.hasOwn(options.models, model) ? options.models[model]! : {};
}

/** @param options - Workspace options. @returns MIME types and extensions for the file chooser. */
export function pickerAccept(options: AiChatAttachmentOptions): string {
  return [...new Set(options.accept ?? [...builtins, ...(options.parsers?.flatMap(parser => parser.accept) ?? [])])].join(",");
}

/** @param accept - Allowed types. @param name - File name. @param type - MIME type. @returns Whether the file is eligible. */
export function matches(accept: readonly string[] | undefined, name: string, type: string): boolean {
  return !accept || accept.some(value => {
    const rule = value.trim().toLowerCase();
    if (rule.startsWith(".")) return name.toLowerCase().endsWith(rule);
    return rule === "*/*" || (rule.endsWith("/*") ? type.startsWith(rule.slice(0, -1)) : rule === type);
  });
}

/** @param options - Host settings. @param model - Selected model. @returns Combined quantity limit. */
export function fileLimit(options: AiChatAttachmentOptions, model?: string): number {
  const count = Math.min(options.maxFiles ?? aiChatAttachmentLimit, modelLimits(options, model).maxFiles ?? Infinity);
  return Number.isSafeInteger(count) && count > 0 ? count : 0;
}

/**
 * @param files - Draft including the prospective file, before reading bytes or sending.
 * @param options - Workspace admission settings.
 * @param model - Model whose restrictions apply.
 * @param prior - Additional count for legacy callers without previous file metadata.
 * @returns The first violated constraint.
 */
export function attachmentIssue(files: readonly Pick<AiChatAttachment, "kind" | "name" | "mediaType" | "size">[],
  options: AiChatAttachmentOptions, model?: string, prior = 0): AiChatAttachmentRejection | undefined {
  const extra = modelLimits(options, model);
  if (files.length + prior > fileLimit(options, model)) return "too-many";
  let total = 0;
  for (const { name, mediaType, kind, size } of files) {
    if (![options, extra].every(item => matches(item.accept, name, mediaType))) return "unsupported";
    const max = options.maxFileSize === undefined ? defaults[kind] * 1024 ** 2 : bytes(options.maxFileSize);
    if (!Number.isSafeInteger(size) || size < 0 || size > Math.min(max, bytes(extra.maxFileSize))) return "too-large";
    total += size;
  }
  if (total > Math.min(bytes(options.maxTotalSize), bytes(extra.maxTotalSize))) return "total-size";
}

/** @param file - Source metadata and local fingerprint. @returns Identity for deduplication, including filename. */
export function fileIdentity(file: AiChatAttachment): string {
  return file.fingerprint ? JSON.stringify([file.name, file.mediaType, file.fingerprint, file.parserKey]) : file.id;
}
