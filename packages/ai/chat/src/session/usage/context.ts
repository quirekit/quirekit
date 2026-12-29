import type { ContextLimitChoice } from "./types";
import { quireAiDefaultContextTokens } from "@quirekit/ai-runtime";
import type { AiChatContextLimit, AiChatContextUsage } from "../../conversations/types";
import type { AiChatModelDescriptor } from "../../types";
import { tokenAmount } from "./amounts";

/** Usable context offered in addition to a model's suggestion. */
const offered = [256_000, quireAiDefaultContextTokens];

/**
 * @param usage - Latest context usage.
 * @returns Percentage of the way to automatic compaction, or of the window when it has no boundary.
 */
export function contextShare(usage: AiChatContextUsage | undefined): number | undefined {
  const whole = usage?.compactAt || usage?.window;
  return usage && whole ? Math.min(100, Math.round(usage.tokens / whole * 100)) : undefined;
}

/**
 * Lists the usable context a person can choose. Sizes the model cannot hold are left out, so a small model offers its
 * own limit only.
 * @param model - Selected model.
 * @param window - Context the model accepts, when known.
 * @param limit - Current choice.
 * @param fallback - Preselected size for models without a suggestion.
 * @param locale - Product language.
 * @returns Choices from small to large, and the current one.
 */
export function contextLimitChoices(model: AiChatModelDescriptor, window: number | undefined, limit: AiChatContextLimit | undefined, fallback: number,
  locale: "zh-CN" | "en"): { readonly choices: readonly ContextLimitChoice[]; readonly value: string } {
  const zh = locale === "zh-CN";
  const preset = model.suggestedContextTokens ?? fallback;
  const fits = (tokens: number) => window === undefined || tokens < window;
  const sizes = [...new Set([...offered, preset, ...(typeof limit === "number" ? [limit] : [])])].filter(fits).sort((a, b) => a - b);
  const mark = model.suggestedContextTokens === undefined ? zh ? "（默认）" : " (default)" : zh ? "（建议）" : " (suggested)";
  return {
    choices: [...sizes.map(tokens => ({ value: String(tokens), label: tokenAmount(tokens) + (tokens === preset ? mark : "") })),
      { value: "model", label: (zh ? "模型上限" : "Model limit") + (window === undefined ? "" : zh ? ` ${tokenAmount(window)}` : `, ${tokenAmount(window)}`) }],
    value: typeof limit === "number" && fits(limit) ? String(limit) : "model"
  };
}
