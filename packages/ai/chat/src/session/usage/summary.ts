import type { QuireAiModelRequestUsage } from "@quirekit/ai-runtime";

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
