import type { ChatMessageOffers } from "./types";
import type { AiChatMessage } from "../types";

/** Failures another model or a shorter conversation can get past. */
const recoverable = new Set(["rate-limited", "context-exceeded", "provider-failed", "timeout"]);

/**
 * @param message - Message.
 * @param interrupted - Whether its turn failed or stopped.
 * @param hasPrompt - Whether the request before it can be put back into the draft.
 * @param complete - Whether it is a finished answer.
 * @param offers - What the conversation supports.
 * @param locale - Product language.
 * @returns Actions under the message.
 */
export function messageActions(message: AiChatMessage, interrupted: boolean, hasPrompt: boolean, complete: boolean, offers: ChatMessageOffers,
  locale: "zh-CN" | "en"): { id: string; label: string; icon?: string }[] {
  if (message.role !== "assistant") return [];
  const zh = locale === "zh-CN";
  if (complete && !interrupted) return offers.branch ? [{ id: "branch", label: zh ? "从这里分出新对话" : "Branch a new conversation from here", icon: "gitBranch" }] : [];
  if (!interrupted || !hasPrompt) return [];
  const failure = message.errorCode ?? "";
  return [
    ...(offers.resume ? [{ id: "resume", label: zh ? "续做未完成部分" : "Resume remaining work" }] : []),
    ...(offers.switchModel && recoverable.has(failure) ? [{ id: "retry-other-model", label: zh ? "换个模型重试" : "Retry with another model" }] : []),
    ...(offers.compact && failure === "context-exceeded" ? [{ id: "compact", label: zh ? "压缩对话记录" : "Compact the conversation" }] : []),
    { id: "restore-prompt", label: zh ? "将原请求加入草稿" : "Add original request to draft" }
  ];
}
