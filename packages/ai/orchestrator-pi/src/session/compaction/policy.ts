import { AgentHarness, type AgentHarnessOptions, type AgentMessage, type AgentLane, type Context } from "@earendil-works/pi-agent-core";
import { BACKGROUND_CONTEXT } from "@earendil-works/pi-agent-core/harness/context";
import type { Models, Tool } from "@earendil-works/pi-ai";
import { skillReferences } from "./continuation";
import { keepContext, writeKept } from "./kept";
import { fixedTokens, projectedTokens, pruneReads } from "./pressure";
import { summaryCompletion, summaryPrefix } from "./summary";

/**
 * @param lane - The active conversation branch.
 * @param context - Native cancellation context.
 * @returns Whether the window has a real model measurement since the last summary.
 */
async function measuredSinceSummary(lane: AgentLane, context: Context): Promise<boolean> {
  const newer = await lane.findEntries({ stopAtType: "compaction", type: "message" }, context);
  return newer.some(entry => entry.type === "message" && entry.message.role === "assistant"
    && entry.message.stopReason !== "error" && entry.message.stopReason !== "aborted");
}

/**
 * @param messages - Raw recent history kept by the previous checkpoint.
 * @returns True if the history contains new information a summary can actually replace.
 */
function hasHistory(messages: readonly AgentMessage[]): boolean {
  return messages.some(message => message.role !== "compactionSummary");
}

/**
 * Each harness owns its projection. The shared provider registry and sibling helpers never inherit it.
 * @param options - Native session, model, instructions and compaction settings.
 * @param instruction - Current instruction, refreshed on profile changes.
 * @param words - Reads the person's own words from a composed user message.
 * @param reviews - Reads the current state of earlier edits under review.
 * @returns Native harness and interrupted operations for the existing reconciliation path.
 */
export async function createDocumentHarness(options: AgentHarnessOptions<undefined>, instruction: () => string, words?: (text: string) => string,
  reviews: () => readonly string[] = () => []) {
  let complete: Models["completeSimple"] | undefined;
  let structural = false;
  // Only the single, non-streaming summary boundary changes. Bind all other registry methods to their owner.
  const models = new Proxy(options.models, {
    get(target, key) {
      if (key === "completeSimple" && structural && complete) return complete;
      const member = Reflect.get(target, key, target);
      return typeof member === "function" ? member.bind(target) : member;
    }
  });
  const opened = await AgentHarness.create<undefined>({ ...options, models, systemPrompt: instruction }, BACKGROUND_CONTEXT);
  const { harness } = opened;
  harness.hooks.on("before_request", event => {
    structural = event.step === "compaction";
    return undefined;
  });
  harness.events.on("compaction_end", () => { complete = undefined; structural = false; });
  harness.hooks.on("before_compaction", async (event, context) => {
    complete = undefined;
    const p = event.preparation;
    const { previousSummary, messagesToSummarize, turnPrefixMessages, retainedTail } = p;
    const empty = !hasHistory(messagesToSummarize) && !hasHistory(turnPrefixMessages);
    if (empty) return { decline: true };

    const lane = await harness.lane(event.lane, context);
    const model = await lane.getModel(context);
    if (!model) return undefined;
    const prompt = instruction();
    const active = await lane.getActiveTools(context);
    const byName = new Map((await harness.getTools(context)).map(tool => [tool.name, tool]));
    const tools: Tool[] = [];
    for (const name of active) {
      const tool = byName.get(name);
      if (tool) tools.push({ name, description: tool.description, parameters: tool.parameters });
    }
    const fixed = fixedTokens(prompt, tools);
    if (event.reason === "threshold") {
      const limit = model.contextWindow - p.settings.reserveTokens;
      // The assistant usage carried in a retained tail still describes the pre-compaction transcript.
      if (previousSummary && !await measuredSinceSummary(lane, context)) {
        const size = projectedTokens(previousSummary, [...messagesToSummarize, ...turnPrefixMessages, ...retainedTail]);
        if (fixed + size <= limit) return { decline: true };
      }
      const local = pruneReads(p, limit, fixed);
      if (local) return { compaction: local };
    }
    const states = reviews();
    const prefix = tools.length === active.length ? summaryPrefix(event, prompt, tools, fixed, model, states) : undefined;
    const skills = tools.some(tool => tool.name === "skill_read")
      ? skillReferences([...messagesToSummarize, ...turnPrefixMessages]) : "";
    const messages = (await lane.findEntries({ type: "message" }, context)).reverse().flatMap(entry => entry.type === "message" ? [entry.message] : []);
    const kept = writeKept(keepContext(messages, retainedTail, model.contextWindow, words), states);
    complete = summaryCompletion(options.models, prefix, options.session.metadata.id + ":" + lane.name, skills + kept, event, states);
    return undefined;
  });
  return opened;
}
