import type { AiChatMessage, AiChatWorkspaceOptions } from "../../types";
import { summarizeRequests } from "./summary";

/** @param messages - Conversation visible to the person. @param prices - Optional host rate table.
 * @returns Per-model totals derived entirely from terminal traces.
 */
export function conversationUsage(messages: readonly AiChatMessage[], prices?: AiChatWorkspaceOptions["modelPrices"]) {
  const groups = new Map<string, AiChatMessage[]>();
  for (const message of messages) {
    if (message.role !== "assistant" || message.pending || !message.parts?.some(p => p.kind === "trace" && p.entry.requests?.length)) continue;
    const id = message.modelId ?? "";
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id)!.push(message);
  }
  return [...groups].map(([id, turns]) => {
    const traces = turns.flatMap(turn => turn.parts?.flatMap(p => p.kind === "trace" && p.entry.kind === "agent" && p.entry.requests?.length ? [p.entry] : []) ?? []);
    const requests = traces.flatMap(t => t.requests ?? []);
    const totals = summarizeRequests(requests);
    const first = summarizeRequests(traces[0]?.requests ?? []);
    const later = summarizeRequests(traces.slice(1).flatMap(t => t.requests ?? []));
    const rate = prices?.[id];
    const { input, output, cacheRead, cacheWrite } = totals;
    const price = rate && totals.reported === requests.length && (cacheWrite === 0 || rate.cacheWrite !== undefined)
      ? (Math.max(0, input - cacheRead - cacheWrite) * rate.input + output * rate.output + cacheRead * rate.cacheRead +
        cacheWrite * (rate.cacheWrite ?? 0)) / 1000000 : undefined;
    const times = traces.flatMap(t => t.durationMs !== undefined ? [t.durationMs] : []).sort((a, b) => a - b);
    return { id, totals, requests: requests.length, first, later, turns: turns.length, failures: turns.filter(t => t.status === "error").length,
      p95: times[Math.ceil(times.length * 0.95) - 1], price, currency: rate?.currency };
  });
}
