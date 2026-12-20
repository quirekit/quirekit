import type { AgentHarness, Entry } from "@earendil-works/pi-agent-core";
import type { Usage } from "@earendil-works/pi-ai";
import type { QuireAiModelRequestUsage, QuireAiTokenUsage } from "@quirekit/ai-runtime";
import { projectedTokens } from "../session/compaction/pressure";

/**
 * Pi separates cached input from fresh input, but includes reasoning in output.
 * @param usage - One native response, never the session totals.
 * @param thought - Whether the provider emitted a thinking block.
 * @returns Provider-neutral counters, or no report for the empty usage Pi assigns to missing data.
 */
function tokens(usage: Usage, thought: boolean): QuireAiTokenUsage | undefined {
  const { input, output, cacheRead, cacheWrite, reasoning } = usage;
  if (![input, output, cacheRead, cacheWrite].every(n => Number.isSafeInteger(n) && n >= 0)) return undefined;
  const totalInput = input + cacheRead + cacheWrite;
  if (!totalInput && !output) return undefined;
  // Some adapters default an omitted reasoning breakdown to zero even when a thinking block was streamed.
  const known = reasoning !== undefined && Number.isSafeInteger(reasoning) && reasoning >= (thought ? 1 : 0) && reasoning <= output;
  return Object.freeze({ input: totalInput, cacheRead, cacheWrite, output, ...(known ? { reasoning } : {}) });
}

/**
 * Each harness drives one lane at a time. Helpers have distinct harnesses but append to the same task list.
 * @param harness - Harness producing request-local events.
 * @param runId - Operation allowed to contribute tool activity.
 * @param requests - This task's admission order, shared with its helpers.
 * @param helper - Parallel helper ordinal, if any.
 * @returns Admission callback and listener cleanup for this lane.
 */
export function observeRequestUsage(harness: AgentHarness<undefined>, runId: string, requests: QuireAiModelRequestUsage[], helper?: number) {
  let index = -1;
  let startedAt = 0;
  let thought = false;
  let lane: string | undefined;
  let tools: string[] = [];
  let summary: Pick<QuireAiModelRequestUsage, "summaryReason" | "contextBefore" | "summarizedMessages" | "retainedMessages"> | undefined;
  const checkpoints = new Map<string, number>();
  const unsubscribe = [
    harness.hooks.on("before_compaction", event => {
      if (event.runId !== runId) return undefined;
      const { messagesToSummarize, turnPrefixMessages, retainedTail, tokensBefore } = event.preparation;
      summary = { summaryReason: event.reason, contextBefore: tokensBefore,
        summarizedMessages: messagesToSummarize.length + turnPrefixMessages.length, retainedMessages: retainedTail.length };
      return undefined;
    }),
    harness.events.on("compaction_end", event => {
      // A split turn can require two calls. Charge the resulting checkpoint only to the final one.
      if (event.runId !== runId) return;
      if (event.status === "completed" && requests[index]?.summary) checkpoints.set(event.entryId, index);
      summary = undefined;
    }),
    harness.hooks.on("after_response", event => {
      if (event.runId === runId && event.lane === lane) thought = event.message.content.some(part => part.type === "thinking");
      return undefined;
    }),
    harness.events.on("usage", event => {
      // Only the first settled row belongs to the pending request. Later adjustments or tool-provided
      // usage must not count the response again. A missing row stays visible as an incomplete request.
      if (event.lane !== lane || event.row.adjustment) return;
      lane = undefined;
      requests[index] = { ...requests[index]!, durationMs: Math.max(0, Date.now() - startedAt), tokens: tokens(event.row.usage, thought) };
    }),
    harness.events.on("tool_start", event => {
      if (event.runId === runId && index >= 0) tools.push(event.toolName);
    }),
    harness.events.on("tool_end", event => {
      if (event.runId !== runId || index < 0 || !event.isError) return;
      const request = requests[index]!;
      requests[index] = { ...request, toolFailures: request.toolFailures + 1 };
    })
  ];
  return {
    /** @param event - Request admitted by the turn budget, before provider work starts. */
    start(event: { lane: string; attempt: number; step: string }): void {
      lane = event.lane;
      startedAt = Date.now();
      thought = false;
      tools = [];
      index = requests.length;
      requests.push({ attempt: event.attempt, tools, toolFailures: 0, ...(helper ? { helper } : {}),
        ...(event.step === "compaction" || event.step === "branch_summary" ? { summary: true, ...summary } : {}) });
    },
    /**
     * Join the committed entries to their originating requests without querying the transcript again.
     * @param entries - Entries already collected to read the assistant response.
     * @param prefix - Deferred estimate of the instruction and tool cost.
     */
    finish(entries: readonly Entry[], prefix: () => number): void {
      if (!checkpoints.size) return;
      const fixed = prefix();
      for (const entry of entries) {
        if (entry.type !== "compaction") continue;
        const row = checkpoints.get(entry.id);
        if (row !== undefined) requests[row] = { ...requests[row]!,
          contextAfterEstimate: fixed + projectedTokens(entry.summary, entry.retainedTail) };
      }
    },
    /** Stop attribution before this harness is reused. */
    dispose(): void { for (const stop of unsubscribe) stop(); }
  };
}
