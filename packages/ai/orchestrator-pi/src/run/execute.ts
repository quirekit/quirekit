import { BACKGROUND_CONTEXT } from "@earendil-works/pi-agent-core/harness/context";
import type { QuireAiModelRequestUsage } from "@quirekit/ai-runtime";
import { classifyProviderFailure, QuireAiPiError } from "../errors";
import { readFinalAssistantText } from "../conversation";
import { bindSessionDocument, type PiSessionController } from "../session";
import { interactionTools } from "../tools/interaction";
import { createDocumentPiTools } from "../tools";
import { contextUsage, fixedTokens } from "../session/compaction/pressure";
import type { QuireAiPiRunRequest, QuireAiPiRunResult } from "../types";
import { createPiDelegateTool, runPiHelper, type PiHelperSpawner } from "../helpers";
import { createPiRunControl } from "./control";
import { observePiRun, emitPiRunEnd } from "./observe";
import type { PiRunBudgetLimits } from "./types";

/**
 * Appends one prompt and delegates operation execution entirely to Pi Harness.
 * @param sessions - Persistent conversation owner.
 * @param request - Public SDK, prompt and presentation observers.
 * @param signal - Coordinator-owned combined cancellation signal.
 * @param timeoutMs - Provider-only idle bound.
 * @param limits - Hard and idle model-turn bounds.
 * @param maxHelpers - Helpers one `delegate` call may start; the tool is not offered when undefined.
 * @returns Successful terminal projection with native session identity.
 */
export async function executePiRun(
  sessions: PiSessionController,
  request: QuireAiPiRunRequest,
  signal: AbortSignal,
  timeoutMs: number,
  limits: PiRunBudgetLimits,
  maxHelpers?: number
): Promise<QuireAiPiRunResult> {
  let requestId = request.requestId;
  const startedAt = Date.now();
  const requests: QuireAiModelRequestUsage[] = [];
  try {
    if (signal.aborted) throw new QuireAiPiError("cancelled", "The document run was cancelled.");
    requestId ??= request.document.captureRequest().id;
    const state = await sessions.configure(request.runtime, request.systemPrompt, request.autoCompactWindow, request.reviews);
    await bindSessionDocument(state.session, request.document.documentId);
    if (signal.aborted) throw new QuireAiPiError("cancelled", "The document run was cancelled.");
    const control = createPiRunControl(state.lane, request.id, signal, timeoutMs);
    let observers: ReturnType<typeof observePiRun> | undefined;
    try {
      const tools = createDocumentPiTools(request.document, state.session.metadata.id, request.id, requestId, control.signal, sessions.seesImages());
      tools.push(...interactionTools(request, control.signal, sessions.seesImages()));
      const parallel = Math.min(maxHelpers ?? 0, request.helperLimit ?? Infinity);
      if (parallel >= 2) tools.push(createPiDelegateTool(helperSpawner(sessions, request.document, request.id, requestId, timeoutMs, limits, parallel, requests), request.actions));
      await state.harness.setTools(tools, BACKGROUND_CONTEXT);
      await state.lane.setActiveTools(tools.map(tool => tool.name), BACKGROUND_CONTEXT);
      const previousTip = await state.lane.getTipId(BACKGROUND_CONTEXT);
      let fixed: number | undefined;
      /** @returns Cost of the current instruction and schemas, computed only after a checkpoint. */
      const prefix = () => fixed ??= fixedTokens(sessions.helperBase().systemPrompt, tools);
      observers = observePiRun(state, request, requestId, control, limits, requests, prefix);
      if (signal.aborted) throw new QuireAiPiError("cancelled", "The document run was cancelled.");
      const admission = await state.lane.accept({ kind: "prompt", prompt: request.prompt, operationId: request.id,
        ...(request.images?.length ? { images: request.images.map(image => ({ type: "image" as const, data: image.data, mimeType: image.mimeType })) } : {}) }, BACKGROUND_CONTEXT);
      if (!admission.ok) throw new QuireAiPiError("session-failed", "The conversation could not accept this request.");
      // A caller may cancel while the admission transaction is committing.
      if (signal.aborted) await control.cancel("cancelled");
      const result = await state.lane.drive({ operationId: request.id, waitForRetry: true }, BACKGROUND_CONTEXT);
      await state.lane.waitForIdle(BACKGROUND_CONTEXT);
      await observers.settled();
      if (control.reason !== undefined) throw new QuireAiPiError(control.reason, failureMessage(control.reason));
      if (!result.ok || result.value.kind !== "settled") {
        throw new QuireAiPiError("session-failed", "The model run did not reach a supported terminal state.");
      }
      if (result.value.outcome.status !== "completed") {
        if (result.value.outcome.status === "aborted") throw new QuireAiPiError("cancelled", "The document run was cancelled.");
        const code = classifyProviderFailure(await failureText(state, result.value.outcome));
        throw new QuireAiPiError(code, code === "rate-limited" ? "The model provider is rate limiting or out of quota."
          : code === "context-exceeded" ? "The conversation exceeds the model's context window." : "The model could not complete this request.");
      }
      const entries = await state.lane.findEntries(previousTip ? { stopAtId: previousTip } : undefined, BACKGROUND_CONTEXT);
      const owned = [];
      for (const entry of entries) {
        if (entry.id === previousTip) break;
        if (entry.type === "message") owned.push(entry.message);
      }
      // Block ids address blocks for the model; the reply people read names blocks instead.
      const content = request.document.presentReply(readFinalAssistantText(owned.reverse(), 0));
      if (content.length === 0) throw new QuireAiPiError("invalid-response", "The model completed without a visible response or tool result.");
      const { runtime, autoCompactWindow } = sessions.helperBase();
      observers.finish(entries, prefix);
      const context = contextUsage(entries, runtime.model, autoCompactWindow, prefix);
      const entryId = await state.lane.getTipId(BACKGROUND_CONTEXT);
      emitPiRunEnd(request, startedAt, requests);
      return { content, sessionId: state.session.metadata.id, operationId: request.id, status: "completed", requests,
        ...(context ? { context } : {}), ...(entryId ? { entryId } : {}) };
    } finally {
      observers?.dispose();
      control.dispose();
    }
  } catch (error) {
    const failure = error instanceof QuireAiPiError ? error
      : new QuireAiPiError(signal.aborted ? "cancelled" : "session-failed", signal.aborted ? "The document run was cancelled." : "The conversation could not complete this request.");
    emitPiRunEnd(request, startedAt, requests, failure);
    throw failure;
  } finally {
    // The caller may still need its request for a review after Pi completes.
    if (request.requestId === undefined && requestId !== undefined) request.document.releaseRequest(requestId);
  }
}

/**
 * Provides stable public termination text without upstream response data.
 * @param code - Local termination classification.
 * @returns Safe explanation.
 */
function failureMessage(code: string): string {
  if (code === "timeout") return "The model stopped responding before the idle deadline.";
  if (code === "turn-budget-exceeded") return "The document run reached its model-turn budget.";
  if (code === "no-progress") return "Consecutive model turns made no document progress.";
  return "The document run was cancelled.";
}

/**
 * @param state - Session authorities of the failed run.
 * @param outcome - Terminal record of the run.
 * @returns The provider's error code and message and the last assistant error, for classification.
 */
async function failureText(state: Awaited<ReturnType<PiSessionController["get"]>>, outcome: unknown): Promise<string> {
  const error = (outcome as { error?: { code?: unknown; message?: unknown } }).error;
  const parts = [error?.code, error?.message].filter((part): part is string => typeof part === "string");
  try {
    const entries = await state.lane.findEntries(undefined, BACKGROUND_CONTEXT);
    const last = entries.find(entry => entry.type === "message" && entry.message.role === "assistant");
    const message = last?.type === "message" ? last.message as { errorMessage?: unknown } : undefined;
    if (typeof message?.errorMessage === "string") parts.push(message.errorMessage);
  } catch { /* The record is read only to name the failure. */ }
  return parts.join(" ");
}

/**
 * Starts helpers with the main run's model, instruction and document request, each under the main run's idle bound and
 * a turn bound of its own; they get the document tools, never `delegate` itself.
 * @param sessions - Conversation owner, holding the model and instruction of this run.
 * @param document - Document SDK of the request.
 * @param runId - Main run identity.
 * @param requestId - Captured request the helpers edit under.
 * @param timeoutMs - Provider idle deadline.
 * @param limits - Turn bounds of the main run.
 * @param maxHelpers - Most helpers one call may start.
 * @param requests - Task-wide model accounting in admission order.
 * @returns The spawner `delegate` uses.
 */
function helperSpawner(sessions: PiSessionController, document: QuireAiPiRunRequest["document"], runId: string, requestId: string, timeoutMs: number,
  limits: PiRunBudgetLimits, maxHelpers: number, requests: QuireAiModelRequestUsage[]): PiHelperSpawner {
  let calls = 0;
  return {
    maxHelpers,
    spawn(prompt, index, signal) {
      const base = sessions.helperBase();
      const helper = ++calls;
      return runPiHelper({
        ...base, document, requestId, prompt, signal, timeoutMs, seesImages: sessions.seesImages(),
        runId: `${runId}:helper-${helper}-${index + 1}`, requests, helper,
        limits: { maxModelTurns: Math.min(helperTurns, limits.maxModelTurns), maxIdleTurns: limits.maxIdleTurns }
      });
    }
  };
}

/** Model turns one helper may take: enough to read, draw and correct a group of slides. */
const helperTurns = 24;
