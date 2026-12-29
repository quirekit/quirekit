import type { QuireKitChatActionDetails } from "@quirekit/ui";
import type { AiChatController, AiChatLocale } from "../types";
import { continuation } from "../session/continuation";
import type { ChatMessageComposer } from "./types";

/**
 * Restore only the original user request paired with this conversation's answer.
 * @param controller - Current conversation, scoped to one document.
 * @param locale - Active workspace language.
 * @param action - A toolbar action or an explicit resume request from a task.
 * @param composer - Native draft and model menu.
 * @param step - When present, restrict continuation to this step.
 */
export function runChatMessageAction(controller: AiChatController, locale: AiChatLocale, action: QuireKitChatActionDetails,
  composer: ChatMessageComposer, step?: string): void {
  const { actionId, messageId } = action;
  if (actionId === "compact") return composer.compact();
  const { messages } = controller.getSnapshot();
  const index = messages.findIndex(message => message.id === messageId);
  const answer = messages[index];
  if (answer?.role !== "assistant") return;
  if (actionId === "branch") {
    void controller.branchConversation(answer.id);
    return;
  }
  const prompt = messages[index - 1];
  if (prompt?.role !== "user") return;
  if (actionId === "resume") {
    composer.addToDraft(continuation(answer, prompt.content, locale === "zh-CN", step), prompt.attachments, prompt.references);
    return;
  }
  if (actionId !== "restore-prompt" && actionId !== "retry-other-model") return;
  composer.addToDraft(prompt.content, prompt.attachments, prompt.references);
  if (actionId === "retry-other-model") composer.openModelMenu();
}
