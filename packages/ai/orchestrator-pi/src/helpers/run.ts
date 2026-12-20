import { MemorySessionRepo } from "@earendil-works/pi-agent-core";
import { BACKGROUND_CONTEXT } from "@earendil-works/pi-agent-core/harness/context";
import { readFinalAssistantText } from "../conversation";
import { createPiRunBudget } from "../run/budget";
import { createPiRunControl } from "../run/control";
import { observeRequestUsage } from "../run/usage";
import { observeContinuation } from "../session/compaction/continuation";
import { fixedTokens } from "../session/compaction/pressure";
import { createDocumentHarness } from "../session/compaction/policy";
import { modelCompactionSettings } from "../session/configuration";
import { createDocumentPiTools } from "../tools";
import type { PiHelperOptions, PiHelperOutcome } from "./types";

/**
 * Runs one helper: its own in-memory Pi conversation with the main conversation's model, instruction and document
 * tools, under its own turn budget. Its transcript is not kept; only its last reply returns.
 * @param options - Model, document request, prompt and bounds.
 * @returns How the helper's work ended.
 */
export async function runPiHelper(options: PiHelperOptions): Promise<PiHelperOutcome> {
  const started = Date.now();
  let turns = 0, output = 0;
  const repo = new MemorySessionRepo();
  const session = await repo.create({}, BACKGROUND_CONTEXT);
  const { harness } = await createDocumentHarness({
    session, models: options.models, model: options.runtime.model, thinkingLevel: options.runtime.thinkingLevel ?? "off",
    toolExecution: "sequential", compaction: modelCompactionSettings(options.runtime.model, options.autoCompactWindow)
  }, () => options.systemPrompt);
  const lane = await harness.lane("helper", BACKGROUND_CONTEXT);
  const sessionId = session.metadata.id;
  const control = createPiRunControl(lane, options.runId, options.signal, options.timeoutMs);
  const budget = createPiRunBudget(options.document, sessionId, options.runId, options.requestId, options.limits);
  const usage = observeRequestUsage(harness, options.runId, options.requests, options.helper);
  // The helper's model requests pass the same admission as the main run's: a turn bound, an idle bound and a provider deadline.
  const unsubscribers = [
    observeContinuation(harness, options.runId, options.document, options.requestId, options.runtime.model.contextWindow),
    harness.hooks.on("before_request", async event => {
      if (event.step === "assistant" && event.attempt === 1) {
        const stop = budget.admit();
        if (stop !== undefined) {
          await control.cancel(stop);
          return undefined;
        }
      }
      usage.start(event);
      control.touchProvider();
      return undefined;
    }),
    harness.events.on("tool_start", event => { budget.start(event.toolCallId, event.toolName, event.args); }),
    harness.events.on("tool_end", event => { budget.end(event.toolCallId, event.isError); }),
    harness.events.on("message_end", event => {
      if (event.message.role !== "assistant") return;
      control.stopProvider();
      turns += 1;
      output += (event.message as { usage?: { output?: number } }).usage?.output ?? 0;
    })
  ];
  try {
    const tools = createDocumentPiTools(options.document, sessionId, options.runId, options.requestId, control.signal, options.seesImages);
    await harness.setTools(tools, BACKGROUND_CONTEXT);
    await lane.setActiveTools(tools.map(tool => tool.name), BACKGROUND_CONTEXT);
    const admission = await lane.accept({ kind: "prompt", prompt: options.prompt, operationId: options.runId }, BACKGROUND_CONTEXT);
    if (!admission.ok) return { ok: false, text: "", reason: "it could not start" };
    const result = await lane.drive({ operationId: options.runId, waitForRetry: true }, BACKGROUND_CONTEXT);
    await lane.waitForIdle(BACKGROUND_CONTEXT);
    const entries = await lane.findEntries(undefined, BACKGROUND_CONTEXT);
    usage.finish(entries, () => fixedTokens(options.systemPrompt, tools));
    const text = readFinalAssistantText(entries.reverse().flatMap(entry => entry.type === "message" ? [entry.message] : []), 0);
    const completed = result.ok && result.value.kind === "settled" && result.value.outcome.status === "completed";
    const stats = { turns, output, ms: Date.now() - started };
    return control.reason !== undefined ? { ok: false, text, reason: control.reason, ...stats }
      : completed ? { ok: true, text, ...stats } : { ok: false, text, reason: "the model could not complete it", ...stats };
  } finally {
    usage.dispose();
    for (const unsubscribe of unsubscribers) unsubscribe();
    control.dispose();
    await harness.close(BACKGROUND_CONTEXT);
    await repo.close(BACKGROUND_CONTEXT);
  }
}
