import type { AiChatAttachment } from "./types";
import { readAiChatAttachments } from "./read";
import { policy } from "./policy";
import type { AiChatMessage, AiChatWorkspaceOptions } from "../types";
import type { ChatState } from "../session/types";
import { publish } from "../session/state";

/** @param file - Parsed file, potentially with a local renderer. @param change - Retention or identity update.
 * @returns A snapshot preserving non-enumerable local capabilities.
 */
function copy(file: AiChatAttachment, change: Partial<AiChatAttachment>): AiChatAttachment {
  const next = { ...file, ...change };
  if (file.renderPages) Object.defineProperty(next, "renderPages", { value: file.renderPages });
  if (file.original) Object.defineProperty(next, "original", { value: file.original, enumerable: false });
  return next;
}

/** @param messages - Active history. @returns Only explicitly retained originals cross the persistence boundary. */
export function storedMessages(messages: readonly AiChatMessage[]): readonly AiChatMessage[] {
  return messages.map(message => !message.attachments?.length ? message : { ...message, attachments: message.attachments.map(item => {
    const { original, renderPages: _, ...plain } = item;
    return original && item.retained ? { ...plain, original } : plain;
  }) });
}

/** @param messages - Persisted history. @param options - Current host. @returns Fresh local renderers, without executing remote parsers. */
export function hydrateFiles(messages: readonly AiChatMessage[], options: AiChatWorkspaceOptions): readonly AiChatMessage[] {
  const settings = policy(options.attachments);
  return messages.map(message => !message.attachments?.length ? message : { ...message, attachments: message.attachments.map(file => {
    if (file.renderPages || !file.retained || typeof File === "undefined" || !(file.original instanceof File) || options.attachments === false) return file;
    const original = file.original;
    const local = copy(file, {});
    try {
      const renderer = settings.renderer?.(original) ?? (file.parserKey ? undefined : options.attachmentRenderer?.(original)
        ?? (/\.pdf$/iu.test(file.name) ? async (pages: readonly number[], overview: boolean, signal: AbortSignal) =>
          (await import("./pdf")).pdfRenderer(original)(pages, overview, signal) : undefined));
      if (renderer && !local.renderPages) Object.defineProperty(local, "renderPages", { value: renderer });
    } catch { /* Parsed text remains readable when the visual provider is missing. */ }
    return local;
  }) });
}

/** Apply a file action only if the same document, conversation and file are still displayed.
 * @param state - Conversation owner.
 * @param options - Active policy and local rendering adapters.
 * @param source - Current library entry.
 * @param action - Explicit action.
 * @param signal - Dialog lifetime.
 * @returns Whether the file was updated.
 */
export async function manageFile(state: ChatState, options: AiChatWorkspaceOptions, source: AiChatAttachment,
  action: "remove" | "retain" | "forget" | "reparse", signal: AbortSignal): Promise<boolean> {
  const initial = state.snapshot;
  if (initial.pending || state.resetting || !initial.messages.some(message => message.attachments?.includes(source))) return false;
  let replacement: AiChatAttachment | undefined;
  if (action !== "remove") {
    if (!source.original || options.attachments === false) return false;
    if (action === "reparse") {
      const result = await readAiChatAttachments([source.original], 0, options.attachmentRenderer,
        { options: policy(options.attachments), model: initial.selectedModelId, signal });
      if (!result.accepted[0]) return false;
      replacement = copy(result.accepted[0], { id: source.id, retained: source.retained });
    } else replacement = copy(source, { retained: action === "retain" });
  }
  if (state.destroyed || state.resetting || signal.aborted || state.snapshot.pending || state.snapshot.messages !== initial.messages ||
    initial.conversationId !== state.snapshot.conversationId) return false;
  const update = (files: readonly AiChatAttachment[]) => files.flatMap(item => item.id !== source.id ? [item] : replacement ? [replacement] : []);
  const messages = initial.messages.map(message => {
    if (message.attachments?.some(item => item.id === source.id)) return { ...message, attachments: update(message.attachments) };
    if ((action === "remove" || action === "reparse") && message.evidence?.some(item => item.fileId === source.id)) {
      return { ...message, evidence: message.evidence.filter(item => item.fileId !== source.id) };
    }
    return message;
  });
  publish(state, { messages, draftAttachments: update(state.snapshot.draftAttachments ?? []) });
  return true;
}
