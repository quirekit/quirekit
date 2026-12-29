import type { AiChatLocale, AiChatSnapshot } from "../../types";
import type { AttachmentCursor } from "./types";

const chunk = 8000;

/** Match attachment_read's one-thousand-code-point lines, including long paragraphs and CRLF.
 * @param value - Raw section text. @param target - One-based line. @returns UTF-16 position for the preview.
 */
function lineOffset(value: string, target: number): number {
  if (target <= 1) return 0;
  let n = 1;
  for (const logical of value.matchAll(/[^\n]*\n|[^\n]+$/gu)) {
    const body = logical[0].replace(/\r?\n$/u, "");
    if (body.length <= 1000) {
      if (n++ === target) return logical.index ?? 0;
    } else for (const chunk of body.matchAll(/.{1,1000}/gsu)) {
      if (n++ === target) return (logical.index ?? 0) + (chunk.index ?? 0);
    }
  }
  return 0;
}

/**
 * @param snapshot - Current document's draft and sent messages.
 * @param id - Explicitly chosen file.
 * @param page - One-based section.
 * @param line - One-based citation line within that section.
 * @param picture - Whether to request a rendered local page.
 * @returns Initial preview cursor for a file belonging to this conversation.
 */
export function openChatFile(snapshot: AiChatSnapshot, id: string, page = 1, line = 1, picture = false): AttachmentCursor | undefined {
  const file = snapshot.draftAttachments?.find(item => item.id === id)
    ?? snapshot.messages.find(message => message.attachments?.some(item => item.id === id))?.attachments?.find(item => item.id === id);
  if (!file || file.kind === "image") return;
  const part = Math.max(0, Math.min(page - 1, (file.parts?.length || 1) - 1));
  const text = file.parts?.[part]?.text ?? file.data;
  const offset = lineOffset(text, line);
  const positions: number[] = [];
  for (let pos = 0; pos < offset;) {
    positions.push(pos);
    pos = chunkEnd(text, pos);
  }
  return { file, part, offset, positions, picture: picture ? page : undefined };
}

/** @param text - Current section. @param offset - Chunk start. @returns Next chunk boundary without splitting a surrogate pair. */
function chunkEnd(text: string, offset: number): number {
  const end = Math.min(text.length, offset + chunk);
  return end < text.length && /[\uD800-\uDBFF]/u.test(text.charAt(end - 1)) ? end + 1 : end;
}

/**
 * @param cursor - Active attachment and position.
 * @param locale - Product language.
 * @returns Localized text and navigation for the visible range only.
 */
export function chatFileRange(cursor: AttachmentCursor, locale: AiChatLocale) {
  const { file, part, offset, picture } = cursor;
  const zh = locale === "zh-CN";
  const section = file.parts?.[part];
  const total = file.parts?.length || 1;
  const text = section?.text ?? file.data;
  const end = chunkEnd(text, offset);
  return {
    end, key: part + "-" + offset,
    description: picture ? (zh ? "原件第 " + picture + " 页" : "Original page " + picture)
      : zh ? "此处仅显示本地提取的文字，版式请查看原文件。" : "Text extracted locally. Check the original for layout.",
    section: section?.name || (zh ? "文本" : "Text"), position: part + 1 + " / " + total,
    text: text.slice(offset, end) || (zh ? "本页没有可提取的文字" : "No text on this page"),
    hasNext: part + 1 < total || end < text.length, hasPrevious: part > 0 || offset > 0
  };
}

/** @param cursor - Active attachment. @param direction - Forward or backward. @returns Next range in this file. */
export function moveChatFile(cursor: AttachmentCursor, direction: -1 | 1): AttachmentCursor {
  const { file, part, offset, positions } = cursor;
  const text = file.parts?.[part]?.text ?? file.data;
  const end = chunkEnd(text, offset);
  if (direction === 1 && end < text.length) return { ...cursor, offset: end, positions:[...positions,offset] };
  if (direction === -1 && positions.length) return { ...cursor, offset:positions.at(-1)!, positions:positions.slice(0,-1) };
  const next = part + direction;
  if (next < 0 || next >= (file.parts?.length || 1)) return cursor;
  return { ...cursor, part:next, offset:0, positions:[] };
}

/** @param cursor - Explicit page image request. @param signal - Current preview's lifetime. @returns A local page data URL when available. */
export async function renderChatFilePage(cursor: AttachmentCursor, signal:AbortSignal): Promise<string | undefined> {
  if (!cursor.picture || !cursor.file.renderPages || signal.aborted) return;
  try {
    const [image] = await cursor.file.renderPages([cursor.picture], false, signal);
    if (!signal.aborted && image && /^image\/(png|jpeg|webp)$/u.test(image.mimeType)) return "data:" + image.mimeType + ";base64," + image.data;
  } catch { /* The caller explains how to reattach the original. */ }
  return;
}
