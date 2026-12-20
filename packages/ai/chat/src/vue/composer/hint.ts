import type { AiChatSnapshot, AiChatWorkspaceOptions } from "../../types";

/** What the composer is doing now. */
export interface ComposerHintState {
  /** Chat is displayed as a phone screen. */
  readonly phone?: boolean;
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
  if (state.phone && state.generating) return state.steer
    ? (zh ? "可插话或排队发送" : "Steer or queue a follow-up")
    : (zh ? "可排队发送下一条" : "Queue a follow-up");
  if (state.generating) return state.steer ? (zh ? "Enter 换行 · 插话或排队发送 · Esc 停止生成" : "Enter for a new line · Steer or queue · Esc to stop")
    : (zh ? "Enter 换行 · 可排队发送 · Esc 停止生成" : "Enter for a new line · Queue a follow-up · Esc to stop");
  if (snapshot.pending) return zh ? "正在切换对话…" : "Switching conversations…";
  if (state.disconnected) {
    if (!options.providerSettings) return options.providerStatus?.label[locale] ?? (zh ? "请在应用设置中配置模型连接。" : "Set up a model connection in your application settings.");
    return zh ? "连接模型后发送，草稿会保留" : "Connect a model to send. Your draft stays here.";
  }
  if (state.queue) return zh ? "可继续排队，或恢复发送待处理的请求" : "Queue another request or resume the queue";
  if (state.phone) return options.references ? (zh ? "输入 @ 引用文档内容" : "Type @ to reference content") : "";
  if (options.references) return zh ? "@ 引用 · Enter 发送 · Shift + Enter 换行" : "@ Reference · Enter to send · Shift + Enter for a new line";
  return zh ? "Enter 发送 · Shift + Enter 换行" : "Enter to send · Shift + Enter for a new line";
}

/**
 * Keep the default side prompt on one line, including the skill shortcut when available.
 * @param options - Host labels and available commands.
 * @param prominent - Whether the start page provides a taller input.
 * @param locale - Product language.
 * @returns The prompt shared by the plain and rich inputs.
 */
export function composerPlaceholder(options: AiChatWorkspaceOptions, prominent: boolean | undefined, locale: "zh-CN" | "en"): string {
  const zh = locale === "zh-CN";
  if (!prominent && options.composerPlaceholder === undefined) {
    if (options.slashCommands) return zh ? "描述需求，或输入 / 使用技能" : "Ask AI or type / for skills";
    return zh ? "想写点什么，或修改哪里？" : "What would you like to do?";
  }
  const text = options.composerPlaceholder ?? (zh ? "描述你想做的内容，可添加图片与文件" : "Describe what you want to make and add any useful images or files");
  if (!options.slashCommands) return text;
  return zh ? `${text}${text.endsWith("？") ? "" : "，"}输入 / 使用技能` : `${text}${text.endsWith("?") ? "" : "."} Type / for skills`;
}
