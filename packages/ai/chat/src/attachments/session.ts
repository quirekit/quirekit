import type { QuireDocumentToolImage } from "@quirekit/ai-runtime";
import type { AiChatMessage, AiChatModelDescriptor, AiChatWorkspaceOptions } from "../types";
import { attachmentIssue, fileIdentity, modelLimits, policy } from "./policy";
import type { AiChatAttachment, AiChatAttachmentOptions } from "./types";

/** @param model - Model selected at acceptance. @returns A serializable scope, excluding credentials. */
export function attachmentScope(model: AiChatModelDescriptor): string {
  return JSON.stringify([model.provider, model.id]);
}

/**
 * @param messages - Only this conversation's messages, including the pending user turn.
 * @param files - References in the current draft, which own the first file numbers.
 * @param model - Do not silently share a reference with a different model.
 * @param setting - Host limits and reuse policy.
 * @returns Previously successful text-bearing documents or renderable slides. Standalone pictures require a new mention.
 */
export function previousFiles(messages: readonly AiChatMessage[], files: readonly AiChatAttachment[], model: AiChatModelDescriptor,
  setting: AiChatWorkspaceOptions["attachments"]): AiChatAttachment[] {
  const options = policy(setting);
  if (setting === false || options.reuse === "explicit") return [];
  const seen = new Set(files.map(fileIdentity));
  const source = attachmentScope(model);
  const previous: AiChatAttachment[] = [];
  for (let index = messages.length - 2; index >= 0; index--) {
    const item = messages[index]!, reply = messages[index + 1]!;
    if (item.role !== "user" || item.attachmentScope !== source || reply.role !== "assistant" || reply.status !== "complete") continue;
    for (const file of item.attachments ?? []) {
      if (file.kind === "image" || (file.visualOnly && (!file.renderPages || !model.capabilities.vision))) continue;
      const key = fileIdentity(file);
      if (seen.has(key) || attachmentIssue([file], options, model.id)) continue;
      seen.add(key);
      previous.push(file);
      if (previous.length === 24) return previous;
    }
  }
  return previous;
}

/** @param options - Workspace. @param model - Selected model. @returns A shared preview budget independent of file count. */
export function previewBudget(options: AiChatAttachmentOptions, model: AiChatModelDescriptor): number {
  const window = model.contextWindowTokens ?? 32000;
  const configured = Math.min(options.previewChars ?? 4800, modelLimits(options, model.id).previewChars ?? Infinity);
  return Math.max(0, Math.floor(Math.min(configured, window * 0.1)));
}

/** @param data - Raw base64. @param type - Actual image encoding. @returns A local, immutable raster. */
function blob(data: string, type: string): Blob {
  return new Blob([Uint8Array.from(atob(data), c => c.charCodeAt(0))], { type });
}

/**
 * @param file - Original raster. Its preview and saved chat message stay unchanged.
 * @param options - Image conversions selected by the host.
 * @param model - Additional limits for the active provider model.
 * @param signal - Turn lifetime.
 * @returns An adapted copy only for the model.
 */
async function prepareFile(file: AiChatAttachment, options: AiChatAttachmentOptions, model: AiChatModelDescriptor, signal: AbortSignal): Promise<AiChatAttachment> {
  const extra = modelLimits(options, model.id);
  const edge = Math.min(options.maxImageDimension ?? Infinity, extra.maxImageDimension ?? Infinity);
  const type = extra.imageFormat ?? options.imageFormat;
  if (file.kind !== "image") return file;
  signal.throwIfAborted();
  if (!model.capabilities.vision && options.ocr) {
    const text = await options.ocr(blob(file.data, file.mediaType), signal);
    if (!text.trim() || text.length > 2_000_000) throw new Error("No readable text.");
    return { ...file, kind: "text", data: text, mediaType: "text/plain" };
  }
  if (edge === Infinity && !type) return file;
  if (!(edge >= 1)) throw new Error("Invalid image bound.");
  const bitmap = await createImageBitmap(blob(file.data, file.mediaType));
  try {
    signal.throwIfAborted();
    const factor = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
    if (factor === 1 && (!type || type === file.mediaType)) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * factor));
    canvas.height = Math.max(1, Math.round(bitmap.height * factor));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Image conversion unavailable.");
    const mediaType = type ?? (file.mediaType === "image/jpeg" ? "image/jpeg" : "image/png");
    if (mediaType === "image/jpeg") { ctx.fillStyle = "white"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL(mediaType, 0.9).split(",")[1];
    if (!data) throw new Error("Empty encoded image.");
    return { ...file, mediaType, data, size: atob(data).length };
  } finally { bitmap.close(); }
}

/**
 * @param originals - Already admitted attachments.
 * @param options - Current workspace limits.
 * @param model - Model selected for this specific turn.
 * @param signal - Turn lifetime.
 * @returns Copies for the model, keeping only one full-size image decoded at any time.
 */
export async function prepareFiles(originals: readonly AiChatAttachment[], options: AiChatAttachmentOptions,
  model: AiChatModelDescriptor, signal: AbortSignal): Promise<AiChatAttachment[]> {
  const files: AiChatAttachment[] = [];
  for (const item of originals) {
    signal.throwIfAborted();
    files.push(await prepareFile(item, options, model, signal));
  }
  // Type rules apply to selected originals. Recheck sizes after conversion, which may increase byte length.
  const sizes = originals.map((file, index) => ({ ...file, size: files[index]!.size }));
  if (attachmentIssue(sizes, options, model.id)) throw new Error("Invalid attachment selection.");
  return files;
}

/** @param file - Live document. @param options - Local OCR. @param signal - Selection cancellation. @returns Extracted pages with gaps filled on demand by host opt-in. */
export async function recognizeMissing(file: AiChatAttachment, options: AiChatAttachmentOptions, signal: AbortSignal): Promise<AiChatAttachment> {
  if (!options.ocr || !file.renderPages || file.renderPages.physicalPages || !file.parts?.some(part => !part.text.trim())) return file;
  const parts = [...file.parts];
  let length = parts.reduce((sum, part) => sum + part.text.length, 0);
  // Open the source once for up to four missing pages. OCR needs individual rasters, never a contact sheet.
  const missing = parts.flatMap((part, i) => part.text.trim() ? [] : [i + 1]);
  for (let start = 0; start < missing.length; start += 4) {
    signal.throwIfAborted();
    const batch = missing.slice(start, start + 4);
    let images: readonly QuireDocumentToolImage[];
    try { images = await file.renderPages(batch, false, signal); }
    catch {
      signal.throwIfAborted();
      break;
    }
    if (images.length !== batch.length) break;
    for (const [i, image] of images.entries()) {
      signal.throwIfAborted();
      // Recognition is optional. A missing language pack must not discard the original text or picture.
      let text: string;
      try { text = await options.ocr(blob(image.data, image.mimeType), signal); }
      catch {
        signal.throwIfAborted();
        continue;
      }
      signal.throwIfAborted();
      if (typeof text !== "string" || length + text.length > 2_000_000) continue;
      length += text.length;
      const index = batch[i]! - 1;
      if (text.trim()) parts[index] = { name: parts[index]!.name + " (OCR)", text };
    }
  }
  const result = { ...file, parts, visualOnly: !parts.some(part => part.text.trim()) };
  Object.defineProperty(result, "renderPages", { value: file.renderPages });
  return result;
}
