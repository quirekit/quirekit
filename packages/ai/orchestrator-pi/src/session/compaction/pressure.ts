import {
  calculateContextTokens, convertToLlm, createCompactionSummaryMessage, estimateTokens,
  type AgentMessage, type CompactionPreparation, type CompactResult, type Entry
} from "@earendil-works/pi-agent-core";
import type { Api, Model, Tool } from "@earendil-works/pi-ai";
import type { QuireAiPiContextUsage } from "../../types";
import { modelCompactionSettings } from "../configuration";

const encoder = new TextEncoder();

/**
 * @param prompt - The current system instruction.
 * @param tools - Public model declarations, without tool handlers.
 * @returns Approximate fixed input cost. Called only when the transcript changes shape.
 */
export function fixedTokens(prompt: string, tools: readonly Tool[]): number {
  const schemas = tools.map(({ name, description, parameters }) => ({ name, description, parameters }));
  return Math.ceil((encoder.encode(prompt).length + encoder.encode(JSON.stringify(schemas)).length) / 4);
}

/**
 * Count only the projected messages. Assistant usage in a retained message describes the old window.
 * @param summary - Latest condensed history.
 * @param tail - Verbatim conversation after it.
 * @returns Estimated conversation size excluding the system and tools.
 */
export function projectedTokens(summary: string, tail: readonly AgentMessage[]): number {
  const messages = convertToLlm([createCompactionSummaryMessage(summary, 0, 0), ...tail]);
  let tokens = 0, extraBytes = 0;
  // Pi's four-character approximation undercounts CJK. Apply the same ratio to UTF-8 text bytes,
  // retaining its native image estimate and excluding binary attachments and internal result details.
  for (const message of messages) {
    tokens += estimateTokens(message);
    if (typeof message.content === "string") {
      extraBytes += encoder.encode(message.content).length - message.content.length;
      continue;
    }
    for (const part of message.content) {
      if (part.type === "image") continue;
      const text = part.type === "text" ? part.text : part.type === "thinking" ? part.thinking : JSON.stringify(part.arguments);
      extraBytes += encoder.encode(text).length - text.length;
    }
  }
  return tokens + Math.ceil(extraBytes / 4);
}

/**
 * @param entries - Current branch in newest-first order.
 * @param model - Selected model.
 * @param workingWindow - Optional independent working window.
 * @param prefix - Lazy cost of instructions and schemas.
 * @returns Occupancy after the latest checkpoint, distinct from task billing.
 */
export function contextUsage(entries: readonly Entry[], model: Model<Api>, workingWindow: number | undefined, prefix: () => number): QuireAiPiContextUsage | undefined {
  const window = model.contextWindow;
  if (!(window > 0)) return undefined;
  const compactAt = window - modelCompactionSettings(model, workingWindow).reserveTokens;
  for (const entry of entries) {
    if (entry.type === "compaction") {
      return { tokens: prefix() + projectedTokens(entry.summary, entry.retainedTail), window, compactAt, estimated: true };
    }
    if (entry.type !== "message" || entry.message.role !== "assistant") continue;
    const tokens = calculateContextTokens(entry.message.usage);
    return tokens > 0 ? { tokens, window, compactAt } : undefined;
  }
  return undefined;
}

/**
 * Replace only successful, superseded read results. The later copy and both calls remain addressable.
 * @param preparation - Pi's safe history boundary, with tool calls and their results.
 * @param limit - Effective pressure boundary for the current model.
 * @param fixed - Approximate fixed prefix cost.
 * @returns A local checkpoint only if it gives enough room to avoid a model call.
 */
export function pruneReads(preparation: CompactionPreparation, limit: number, fixed: number): CompactResult | undefined {
  const { messagesToSummarize, turnPrefixMessages, retainedTail, previousSummary, tokensBefore } = preparation;
  const history = [...messagesToSummarize, ...turnPrefixMessages, ...retainedTail];
  const calls = new Map<string, { name: string; key: string }>();
  for (const message of history) {
    if (message.role !== "assistant") continue;
    for (const part of message.content) {
      if (part.type === "toolCall" && (part.name === "document_read" || part.name === "document_help")) {
        calls.set(part.id, { name: part.name, key: JSON.stringify([part.name, part.arguments]) });
      }
    }
  }
  if (calls.size < 2) return undefined;
  const newer = new Map<string, string>();
  let saved = 0;
  // Keep changed values, errors, images, skills, write receipts and all recent messages untouched.
  for (let i = history.length - 1; i >= 0; i--) {
    const message = history[i]!;
    if (message.role !== "toolResult" || message.isError || message.content.length !== 1) continue;
    const call = calls.get(message.toolCallId);
    const part = message.content[0];
    if (!call || call.name !== message.toolName || part?.type !== "text") continue;
    const { key } = call;
    if (i < history.length - retainedTail.length && part.text.length > 8192 && newer.get(key) === part.text) {
      const shortened = { ...message, content: [{ type: "text" as const, text: "[Identical read repeated later. See the later result.]" }] };
      // Some SDKs also store the same payload as structured details. Leave it only in the original log.
      delete shortened.details;
      saved += estimateTokens(message) - estimateTokens(shortened);
      history[i] = shortened;
    }
    newer.set(key, part.text);
  }
  if (!saved || tokensBefore - saved > limit) return undefined;
  const summary = previousSummary || "Earlier duplicate reads are available in the later tool results.";
  if (fixed + projectedTokens(summary, history) > limit) return undefined;
  return { summary, tokensBefore, retainedTail: history };
}
