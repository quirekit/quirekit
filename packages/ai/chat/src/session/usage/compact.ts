import type { AiChatController, AiChatLocale } from "../../types";

/**
 * @param draft - Draft that might contain a local compaction request.
 * @param supported - Whether the responder supports local compaction.
 * @param plain - Only interpret a plain draft with no files or structured references.
 * @returns Matching command and optional focus.
 */
export function compactChatCommand(draft: string, supported: boolean, plain: boolean) {
  const command = supported && plain ? /^\/compact(?:\s+([\s\S]*))?$/u.exec(draft.trim()) : null;
  return command && { draft, focus: command[1]?.trim() };
}

/**
 * @param controller - Current host's conversation owner.
 * @param locale - Active workspace language.
 * @param focus - Optional note on what to preserve.
 * @param draft - Clear only the exact submitted slash command.
 * @returns Notice only when the controller has nothing to compact and no marker already explains why.
 */
export async function compactChat(controller: AiChatController, locale: AiChatLocale, focus?: string, draft?: string): Promise<string | undefined> {
  const id = controller.getSnapshot().conversationId;
  const done = await controller.compactConversation(focus);
  const after = controller.getSnapshot();
  if (id !== after.conversationId) return;
  if (done) {
    if (draft && after.draft === draft) controller.setDraft("");
    return;
  }
  const last = after.messages.at(-1)?.parts?.at(-1);
  if (after.errorCode || (last?.kind === "compaction" && last.compaction && last.compaction.status !== "completed")) return;
  return locale === "zh-CN" ? "对话还不长，暂时没有可压缩的内容" : "The conversation is still short; there is nothing to compact yet";
}
