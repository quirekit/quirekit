import type { AiChatLocale, AiChatWorkspaceOptions } from "../../types";
import { readPreferences, writePreferences } from "../preferences";

/**
 * @param locale - Product language.
 * @returns Standard document assistant commands in their visible order.
 */
export function chatTools(locale: AiChatLocale) {
  const zh = locale === "zh-CN";
  const library = [
    { value:"files", icon:"folder", label:zh ? "对话资料" : "Conversation files" },
    { value:"usage", icon:"chartColumn", label:zh ? "上下文与用量" : "Context and usage" }
  ] as const;
  return {
    library, more: zh ? "更多" : "More", position: zh ? "面板位置" : "Panel position",
    preferences: { icon:"slidersHorizontal", label:zh ? "回答偏好" : "Answer preferences" },
    settings: { icon:"settings", label:zh ? "AI 连接" : "AI connection" }
  } as const;
}

/**
 * @param options - Live host capabilities and connection state.
 * @returns Pinned actions for the title bar and the rest for its menu; every action is a recovery step while disconnected.
 */
export function chatHeaderActions(options: AiChatWorkspaceOptions) {
  const disconnected = options.providerStatus?.state === "local" || options.providerStatus?.state === "fallback";
  const actions = options.headerActions ?? [];
  return { disconnected, pinned:actions.filter(action => disconnected || action.pinned), menu:disconnected ? [] : actions.filter(action => !action.pinned) };
}

/**
 * @param options - Scope and opt-in features exposed by this host.
 * @param locale - Product language.
 * @returns A local preferences form. Storage is read on open and written only on explicit save.
 */
export function chatPreferenceForm(options: AiChatWorkspaceOptions, locale: AiChatLocale) {
  const zh = locale === "zh-CN";
  const scope = options.projectKey ?? options.documentKey;
  const project = !!options.projectKey;
  const scoped = project ? zh ? "项目偏好" : "Project preferences" : zh ? "文档偏好" : "Document preferences";
  return {
    scope, scoped, scopedHint: zh ? "当前" + scoped : scoped, showParallel: !!options.parallelPlanning && !!scope,
    personal: zh ? "通用偏好" : "General preferences",
    personalHint: zh ? "此浏览器中的通用偏好" : "Preferences for this browser",
    disclosure: zh ? "偏好会随新请求发送给所选模型。清空后保存可停止发送，请勿填写敏感信息。"
      : "Preferences go to the selected model with new requests. Save blank to clear. Omit secrets.",
    parallel: zh ? "允许大任务并行" : "Allow parallel work",
    cost: zh ? "可能增加模型用量" : "May increase model usage",
    submit: zh ? "保存偏好" : "Save preferences",
    read: () => readPreferences(scope),
    save: (value: ReturnType<typeof readPreferences>) => writePreferences(scope, value)
      ? zh ? "已保存在此浏览器" : "Saved in this browser"
      : zh ? "无法保存，请检查浏览器存储权限" : "Browser storage unavailable"
  };
}
