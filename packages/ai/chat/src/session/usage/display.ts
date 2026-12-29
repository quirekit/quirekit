import { quireAiDefaultContextTokens } from "@quirekit/ai-runtime";
import { resolveAiChatSelectedModel } from "../../model-selection";
import type { AiChatController, AiChatLocale, AiChatSnapshot, AiChatWorkspaceOptions } from "../../types";
import { tokenAmount } from "./amounts";
import { contextLimitChoices, contextShare } from "./context";
import { conversationUsage } from "./conversation";

/**
 * @param snapshot - Current session counters and selected model.
 * @param options - Host's context defaults and responder capabilities.
 * @param locale - Active workspace language.
 * @returns Size choices, boundary markers and measured consumption in the usable window.
 */
export function contextDisplay(snapshot: AiChatSnapshot, options: AiChatWorkspaceOptions, locale: AiChatLocale) {
  const zh = locale === "zh-CN";
  const model = resolveAiChatSelectedModel(snapshot.models, snapshot.selectedModelId);
  const usage = snapshot.context;
  const window = usage?.window ?? model.contextWindowTokens;
  const chosen = snapshot.contextLimit;
  const limit = contextLimitChoices(model, window, chosen, options.defaultContextTokens ?? quireAiDefaultContextTokens, locale);
  // The bar represents the usable context, which can be smaller than the full model window.
  const total = window ?? 0;
  const whole = typeof chosen === "number" && (!total || chosen < total) ? chosen : total;
  const along = (tokens: number) => Math.min(100, whole ? tokens / whole * 100 : 0) + "%";
  const amount = usage && ((usage.estimated ? zh ? "约 " : "~" : "") + tokenAmount(usage.tokens) + " / " + tokenAmount(whole));
  const at = usage?.compactAt;
  const boundary = at ? zh ? "到 " + tokenAmount(at) + " 时自动压缩" : "Compacts automatically at " + tokenAmount(at) : "";
  const canCompact = options.responder.compact !== undefined;
  return {
    amount: amount ?? (zh ? "发送后显示" : "Shown after the first request"), limit, boundary, canCompact,
    compactable: canCompact && !snapshot.pending && snapshot.messages.length > 0,
    bar: usage && { value: along(usage.tokens), marker: at ? along(at) : undefined,
      label: amount + (boundary ? (zh ? "，" : ". ") + boundary : "") }
  };
}

/** @param controller - Current workspace. @param value - Context size chosen in the model menu. */
export function selectChatContextLimit(controller: AiChatController, value: string | undefined): void {
  if (value) controller.selectContextLimit(value === "model" ? "model" : Number(value));
}

/**
 * @param snapshot - Active model setting and last reported usage.
 * @param locale - Active workspace language.
 * @returns Compact meter and thinking state below the composer.
 */
export function chatContextStatus(snapshot: AiChatSnapshot, locale: AiChatLocale) {
  const zh = locale === "zh-CN";
  const share = contextShare(snapshot.context);
  const level = snapshot.thinkingLevel;
  const thinking = level === undefined ? undefined : {
    off: zh ? "不思考" : "No thinking", high: zh ? "深度思考" : "Deep thinking", max: zh ? "最大思考" : "Max thinking"
  }[level];
  const label = (zh ? "上下文 " : "Context ") + (snapshot.context?.estimated ? "≈" : "") + share + "%";
  return { share, label, thinking };
}

/**
 * @param row - Token report from the current conversation.
 * @returns Weighted input cache hit rate, or an unknown marker.
 */
function rate(row: { input: number; cacheRead: number }): string {
  return row.input ? Math.round(row.cacheRead * 100 / row.input) + "%" : "—";
}

/**
 * @param snapshot - Messages and configured model names of the displayed conversation.
 * @param prices - Optional application pricing.
 * @param locale - Active workspace language.
 * @returns Display rows with partial reporting preserved. Call only for a visible usage dialog.
 */
export function conversationUsageRows(snapshot: Pick<AiChatSnapshot,"messages"|"models">, prices: AiChatWorkspaceOptions["modelPrices"], locale: AiChatLocale) {
  const zh = locale === "zh-CN";
  return conversationUsage(snapshot.messages, prices).map(group => {
    const { id, turns, totals, failures, requests } = group;
    const name = snapshot.models.find(model => model.id === id)?.label ?? (id || (zh ? "历史模型" : "Previous model"));
    const rows: Array<[string, string]> = [];
    if (totals.reported) {
      rows.push([zh ? "输入" : "Input", totals.input.toLocaleString(locale)], [zh ? "输出" : "Output", totals.output.toLocaleString(locale)],
        [zh ? "首轮 / 追问缓存命中" : "First / later cache hit", rate(group.first) + " / " + rate(group.later)]);
    }
    if (failures || totals.failures) rows.push([zh ? "失败轮次 / 工具错误" : "Failed turns / tool errors", failures + " / " + totals.failures]);
    if (group.price != null) rows.push([zh ? "预估费用" : "Estimated cost", group.price.toFixed(4) + " " + group.currency]);
    const report = totals.reported < requests ? zh ? requests + " 次请求中有 " + totals.reported + " 次返回了用量"
      : totals.reported + " of " + requests + " requests reported usage" : "";
    return { id, name, rows, report, count: turns + (zh ? " 轮" : turns === 1 ? " turn" : " turns") };
  });
}
