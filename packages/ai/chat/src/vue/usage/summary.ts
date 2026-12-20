import type { QuireAiModelRequestUsage } from "@quirekit/ai-runtime";
import { documentTools } from "../process/tools";

/**
 * Add only the counters actually returned. Reasoning is part of output, and writes are part of cache misses.
 * @param requests - Calls from one task, in admission order.
 * @returns Complete activity counts and the sum of known token reports.
 */
export function summarizeRequests(requests: readonly QuireAiModelRequestUsage[]) {
  let input = 0, cacheRead = 0, cacheWrite = 0, output = 0, reported = 0;
  let reasoning: number | undefined = 0;
  let retries = 0, tools = 0, failures = 0;
  let summaries = 0, summaryTokens = 0, summariesReported = 0;
  for (const request of requests) {
    if (request.attempt > 1) retries++;
    tools += request.tools.length;
    failures += request.toolFailures;
    if (request.summary) summaries++;
    if (!request.tokens) continue;
    if (request.summary) {
      summariesReported++;
      summaryTokens += request.tokens.input + request.tokens.output;
    }
    reported++;
    input += request.tokens.input;
    cacheRead += request.tokens.cacheRead;
    cacheWrite += request.tokens.cacheWrite;
    output += request.tokens.output;
    reasoning = reasoning === undefined || request.tokens.reasoning === undefined ? undefined : reasoning + request.tokens.reasoning;
  }
  return { input, cacheRead, cacheWrite, output, reasoning, reported, retries, tools, failures, summaries, summaryTokens, summariesReported };
}

/**
 * @param request - One request and the tools started by its response.
 * @param zh - Whether to use Chinese labels.
 * @returns A compact description without input or document text.
 */
export function requestLabel(request: QuireAiModelRequestUsage, zh: boolean): string {
  const counts = new Map<string, number>();
  for (const name of request.tools) counts.set(name, (counts.get(name) ?? 0) + 1);
  const parts = Array.from(counts, ([name, count]) => {
    const label = documentTools[name]?.[zh ? 0 : 1] ?? name;
    return count > 1 ? `${label} ×${count}` : label;
  });
  if (!parts.length) parts.push(request.summary ? (zh ? "压缩上下文" : "Context summary") : (zh ? "模型回复" : "Model response"));
  if (request.summaryReason === "threshold") parts.push(zh ? "达到阈值" : "Threshold");
  if (request.summaryReason === "overflow") parts.push(zh ? "超限恢复" : "Overflow recovery");
  if (request.contextBefore) parts.push((zh ? "压缩前 " : "Before ") + request.contextBefore.toLocaleString(zh ? "zh-CN" : "en"));
  if (request.contextAfterEstimate) parts.push((zh ? "压缩后约 " : "After ≈") + request.contextAfterEstimate.toLocaleString(zh ? "zh-CN" : "en"));
  if (request.summarizedMessages !== undefined && request.retainedMessages !== undefined) {
    parts.push(zh ? `压缩 ${request.summarizedMessages} 条，保留 ${request.retainedMessages} 条`
      : `${request.summarizedMessages} summarized, ${request.retainedMessages} kept`);
  }
  if (request.helper) parts.unshift(zh ? `助手 ${request.helper}` : `Helper ${request.helper}`);
  if (request.attempt > 1) parts.push(zh ? `第 ${request.attempt - 1} 次重试` : `Retry ${request.attempt - 1}`);
  if (request.toolFailures) parts.push(zh ? `${request.toolFailures} 次失败` : `${request.toolFailures} failed`);
  return parts.join(" · ");
}
