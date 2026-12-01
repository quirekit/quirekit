import type { AiChatSnapshot, AiChatWorkspaceOptions } from "../../types";

/** What the composer is doing now. */
export interface ComposerHintState {
  /** An answer is being written. */
  readonly generating: boolean;
  /** The responder takes additions to a running request. */
  readonly steer: boolean;
  /** No model is connected. */
  readonly disconnected: boolean;
  /** Requests can be queued now. */
  readonly queue: boolean;
}

/**
 * @param options - Workspace options.
 * @param snapshot - Conversation state.
 * @param state - What the composer is doing.
 * @param locale - Product language.
 * @returns The helper line under the composer.
 */
export function composerHint(options: AiChatWorkspaceOptions, snapshot: AiChatSnapshot, state: ComposerHintState, locale: "zh-CN" | "en"): string {
  const zh = locale === "zh-CN";
  if (state.generating) return state.steer ? (zh ? "Enter 换行 · 插话或排队发送 · Esc 停止生成" : "Enter for a new line · Steer or queue · Esc to stop")
    : (zh ? "Enter 换行 · 可排队发送 · Esc 停止生成" : "Enter for a new line · Queue a follow-up · Esc to stop");
  if (snapshot.pending) return zh ? "正在切换对话…" : "Switching conversations…";
  if (state.disconnected) {
    if (!options.providerSettings) return options.providerStatus?.label[locale] ?? (zh ? "请在应用设置中配置模型连接。" : "Set up a model connection in your application settings.");
    return zh ? "连接模型后发送，草稿会保留" : "Connect a model to send. Your draft stays here.";
  }
  if (state.queue) return zh ? "可继续排队，或恢复发送待处理的请求" : "Queue another request or resume the queue";
  return zh ? "Enter 发送 · Shift + Enter 换行" : "Enter to send · Shift + Enter for a new line";
}
