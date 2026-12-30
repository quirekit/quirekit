import type { QuireAiPiErrorCode } from "./types";

/**
 * Names a failed model request by what the person can do about it: wait or switch model on a rate limit, switch to a
 * model with a larger context or compact the conversation when the context is exceeded. Providers word these errors
 * differently, so the status code and common phrases are matched.
 * @param text - Provider error code and message, joined.
 * @returns The failure code.
 */
export function classifyProviderFailure(text: string): QuireAiPiErrorCode {
  if (/\b413\b|request[-_ ]too[-_ ]large|payload too large/iu.test(text)) return "request-too-large";
  if (/\b429\b|rate.?limit|too many requests|quota|insufficient.?(balance|credit)|arrearage|overdue|欠费|余额|限流|频率/i.test(text)) return "rate-limited";
  if (/context.?(length|window)|maximum context|too many tokens|prompt is too long|token limit|exceeds? the (maximum|limit)|上下文/i.test(text)) return "context-exceeded";
  return "provider-failed";
}
