import type { AiChatLocale, AiChatWorkspaceOptions } from "../../types";

/**
 * @param locale - Language of the current product.
 * @param presentation - Optional document-specific permission descriptions.
 * @returns Mode labels, available choices and the direct-write confirmation.
 */
export function chatAuthorizationChoices(locale: AiChatLocale, presentation?: AiChatWorkspaceOptions["authorizationPresentation"]) {
  const generic = locale === "zh-CN"
    ? { "request-approval": "请求批准", "full-access": "完全访问" }
    : { "request-approval": "Request approval", "full-access": "Full access" };
  const labels = {
    "request-approval": presentation?.["request-approval"]?.label ?? generic["request-approval"],
    "full-access": presentation?.["full-access"]?.label ?? generic["full-access"]
  };
  const options = [
    { value: "request-approval", icon: "lock", description: presentation?.["request-approval"]?.description
      ?? (locale === "zh-CN" ? "完成后一次确认全部修改" : "Confirm all changes once at the end") },
    { value: "full-access", icon: "lockOpen", description: presentation?.["full-access"]?.description
      ?? (locale === "zh-CN" ? "无需确认。文档开着修订时仍记为修订" : "No confirmation. Tracked changes still record edits") }
  ] as const;

  return {
    labels, options,
    label: locale === "zh-CN" ? "授权模式" : "Authorization mode",
    title: locale === "zh-CN" ? "启用完全访问？" : "Enable full access?",
    description: locale === "zh-CN" ? "AI 将无需逐次批准即可修改正文。你仍可使用普通撤销。"
      : "AI may edit the document without per-change approval. Ordinary Undo remains available."
  };
}

/**
 * @param current - Selected preset. @param value - Requested preset.
 * @param disabled - Permissions cannot change during a locked operation.
 * @returns Required user action. Never grant direct writes on a single selection.
 */
export function chatAuthorizationIntent(current: string, value: string | undefined, disabled: boolean) {
  if (disabled || current === value) return undefined;
  if (value === "full-access") return "confirm" as const;
  if (value === "request-approval") return value;
  return undefined;
}
