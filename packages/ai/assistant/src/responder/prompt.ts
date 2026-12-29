import { referenceIndex } from "./references";
import type { AiChatAttachment } from "@quirekit/ai-chat/session";
import type { QuireDocumentSdk } from "@quirekit/ai-runtime";

/**
 * Places today's date, the reply language and the request's document context before the user's
 * words. The date stays out of the system instructions so their cached prefix does not change daily.
 * @param document - Document SDK of the request.
 * @param requestId - Captured request identity.
 * @param prompt - User's request.
 * @param now - Current time, in the user's time zone.
 * @returns Prompt sent to the model.
 */
export function composeQuireAiPrompt(document: QuireDocumentSdk, requestId: string, prompt: string, now = new Date()): string {
  const context = document.describeRequest?.(requestId);
  const pad = (value: number) => String(value).padStart(2, "0");
  // Restating the reply language beside the request keeps short progress notes in it too.
  const language = /\p{Script=Han}/u.test(prompt) ? "<language>所有给用户看的文字都用中文，包括工具调用之间的简短说明。</language>" : "";
  const today = `<today>${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${"日一二三四五六".split("").map(day => `星期${day}`)[now.getDay()]}</today>`;
  const head = language === "" ? today : `${today}\n${language}`;
  return context === undefined ? `${head}\n${prompt}` : `${head}\n${context}\n<request>\n${prompt}\n</request>`;
}

/** Starts the style preferences added after a request. */
export const quireAiPreferenceHeading = "\n\nSaved style preferences,";
/** Starts the reading instruction added after a request that covers whole files. */
export const quireAiCoverageHeading = "\nFor whole-file work";
/** Starts the state of earlier edits added after a request. */
export const quireAiReviewHeading = "\n\nWhat became of your earlier edits since you last heard,";
const attachmentsHeading = "\n\n<attachments>\n";

/**
 * Undoes {@link composeQuireAiPrompt} and the additions after the request, so a compaction can keep what the person wrote
 * without the document, date and file contents sent with it.
 * @param prompt - User message as the model received it, or words the person added while an answer was being written.
 * @returns The person's words, followed by the names of attached files.
 */
export function quireAiRequestWords(prompt: string): string {
  if (!prompt.startsWith("<today>")) return prompt.trim();
  const opened = prompt.indexOf("\n<request>\n");
  let words = opened < 0 ? prompt.replace(/^<today>[^\n]*\n(?:<language>[^\n]*\n)?/u, "")
    : prompt.slice(opened + "\n<request>\n".length).replace(/\n<\/request>$/u, "");
  const files = words.lastIndexOf(attachmentsHeading);
  const names = files < 0 ? [] : Array.from(words.slice(files).matchAll(/^<attachment name="([^"\n]*)"/gmu), match => match[1]!);
  if (files >= 0) words = words.slice(0, files);
  for (const heading of [quireAiReviewHeading, quireAiCoverageHeading, quireAiPreferenceHeading]) {
    const added = words.lastIndexOf(heading);
    if (added >= 0) words = words.slice(0, added);
  }
  return words.trim() + (names.length ? `\n[Attached files: ${names.join(", ")}]` : "");
}

/**
 * Writes the text files sent with a request after the person's words, each in its own element, and names the images
 * so the model knows which picture is which.
 * @param attachments - Files sent with the request.
 * @param vision - Whether the selected model can request visual references.
 * @param budget - Shared character allowance for previews. Names and lookup handles are always available.
 * @returns The data block and whether the provider needs tools to retrieve omitted content.
 */
export function quireAiAttachedFiles(attachments: readonly AiChatAttachment[], vision = false, budget = 4800) {
  if (!attachments.length) return { text: "", needsReader: false };
  /** @param value - Untrusted file content. @returns Text that cannot close a data block. */
  const escape = (value: string) => value.replace(/[&"<>]/gu, character => ({ "&": "&amp;", "\"": "&quot;", "<": "&lt;", ">": "&gt;" })[character]!);
  const count = attachments.filter(item => item.kind !== "image").length;
  const share = Math.max(0, Math.floor(budget / Math.max(1, count)));
  // Reallocate unused shares of short text to large files, independent of selection order.
  const inline = new Map<AiChatAttachment, string>();
  let remaining = budget;
  for (const item of attachments) {
    if (item.kind !== "text" || item.data.length > 1200) continue;
    const text = escape(item.data);
    if (text.length > share) continue;
    inline.set(item, text);
    remaining -= text.length;
  }
  const allowance = Math.floor(remaining / Math.max(1, count - inline.size));
  /** @param item - Indexed reference. @returns Whole index rows only, with explicit continuation. */
  function preview(item: AiChatAttachment): string {
    for (let rows = 8; allowance > 0 && rows > 0; rows--) {
      const index = escape(referenceIndex(item, 1, rows));
      if (index.length <= allowance) return index;
    }
    return "";
  }
  const parts = attachments.map((item, index) => {
    const tag = `<attachment name="${escape(item.name)}"`;
    if (item.kind === "image") return tag + (vision ? ' type="image" />' : ' type="image" unavailable="no image input" />');
    const data = inline.get(item);
    if (data !== undefined) return `${tag} role="untrusted-data"${item.truncated ? ' truncated="true"' : ""}>\n${data}\n</attachment>`;
    const visual = vision && item.renderPages ? ' look="attachment_look"' + (item.renderPages.physicalPages ? ' lookBy="physical page, read by section"' : "") : "";
    return `${tag} file="${index + 1}" read="attachment_read"${visual} role="untrusted-data">\n${preview(item)}\n</attachment>`;
  });
  return { text: `${attachmentsHeading}${parts.join("\n")}\n</attachments>`, needsReader: inline.size < count };
}
