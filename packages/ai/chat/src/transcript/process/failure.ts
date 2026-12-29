/** Translate stable harness categories without parsing exception text.
 * @param code - Machine failure category.
 * @param locale - Product language.
 * @returns Recovery-oriented status.
 */
export function failureLabel(code: string | undefined, locale: "zh-CN" | "en"): string {
  const chinese: Record<string, string> = {
    cancelled: "已停止生成。", timeout: "模型响应超时，可重新发送或调整连接。",
    "turn-budget-exceeded": "已达到本轮执行上限，请缩小任务范围后继续。",
    "no-progress": "连续几次修改都没有生效，已停止；已生效的修改仍保留。可展开上面的步骤查看原因。",
    "stale-preview": "文档已更新，这次修改未写入。",
    "provider-failed": "模型请求失败，请检查连接后继续。",
    "stale-view": "个人排序或筛选已更改，本次修改未写入。请重新选择区域后再试。",
    "stale-revision": "工作簿已更新，这批草稿已失效。请基于当前内容重新发起任务。",
    "permission-denied": "当前权限不足以应用草稿。请检查工作簿和选区权限。",
    "draft-discarded": "草稿步骤失败，这批修改已丢弃。可展开步骤查看失败原因。",
    "rate-limited": "模型服务商限流或额度不足，可以稍后重试，或换个模型。",
    "context-exceeded": "对话超出了模型的上下文长度，可以压缩对话记录，或换个上下文更长的模型。",
    "invalid-response": "模型返回无效结果，请检查模型能力或重试。",
    "document-mismatch": "文档已切换，请新建对话后继续。", closed: "会话已关闭，请重新打开编辑器。", busy: "上一轮尚未结束，请等待或停止。"
  };
  if (locale === "zh-CN") return chinese[code ?? ""] ?? "本轮未完成，可以继续发送请求。";
  const english: Record<string, string> = {
    cancelled: "Generation stopped.",
    timeout: "The model timed out. Check the connection or send the request again.",
    "turn-budget-exceeded": "This turn reached its execution limit. Continue with a smaller task.",
    "no-progress": "Several edits in a row changed nothing, so the turn stopped. Applied changes remain; expand the steps above to see why.",
    "stale-preview": "The document changed. This proposed edit was not applied.",
    "provider-failed": "The model request failed. Check the connection before continuing.",
    "stale-view": "The personal sort or filter changed. No changes were applied. Select the cells again and retry.",
    "stale-revision": "The workbook changed. Start a new request using the current revision.",
    "permission-denied": "You no longer have permission to apply the draft.",
    "draft-discarded": "An edit step failed and the draft was discarded. Expand the steps to inspect the failure.",
    "rate-limited": "The provider is rate limiting or out of quota. Try again later or switch models.",
    "context-exceeded": "The conversation exceeds the model's context. Compact it or switch to a model with a longer context.",
    "invalid-response": "The model returned an invalid response. Check its capabilities or try again.",
    "document-mismatch": "The document was switched. Start a new conversation to continue.",
    closed: "This conversation is closed. Reopen the editor to continue.",
    busy: "The previous turn is still running. Wait or stop it before continuing."
  };
  return english[code ?? ""] ?? "The turn did not complete. You can send a follow-up.";
}
