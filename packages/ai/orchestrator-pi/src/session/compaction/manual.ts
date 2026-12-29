import { estimateTokens } from "@earendil-works/pi-agent-core";
import { BACKGROUND_CONTEXT } from "@earendil-works/pi-agent-core/harness/context";
import { QuireAiPiError } from "../../errors";
import type { QuireAiPiCompactOptions, QuireAiPiContextUsage, QuireAiPiModelRuntime } from "../../types";
import type { PiSessionController, PiSessionState } from "../types";
import { contextUsage, fixedTokens } from "./pressure";
import { observeCompaction } from "./progress";

/**
 * Compact a conversation at an explicit user boundary. For short histories Pi's usual tail budget would keep
 * every message and summarize an empty prefix. Retain the latest turn and restore native settings afterwards.
 * @param sessions - Idle conversation owner.
 * @param focus - Optional user instructions on what to preserve.
 * @param runtime - Model selected for the manual request.
 * @param measured - Optional recipient of the new, estimated context size.
 * @param options - Cancellation and progress.
 * @returns Whether Pi committed a checkpoint; false when there was nothing to compact or the person stopped it.
 */
export async function compactConversation(sessions: PiSessionController, focus?: string, runtime?: QuireAiPiModelRuntime,
  measured?: (context: QuireAiPiContextUsage) => void, options: QuireAiPiCompactOptions = {}): Promise<boolean> {
  const state = await sessions.configure(runtime, undefined, options.autoCompactWindow, options.reviews);
  const { harness, lane } = state;
  const { runtime: selected, systemPrompt, autoCompactWindow } = sessions.helperBase();
  const tools = await harness.getTools(BACKGROUND_CONTEXT);
  /** @returns Cost of the instruction and tools. */
  const fixed = () => fixedTokens(systemPrompt, tools);
  const settings = await harness.getCompactionSettings(BACKGROUND_CONTEXT);
  const entries = await lane.findEntries({ stopAtType: "compaction" }, BACKGROUND_CONTEXT);
  let keep = 0;
  for (const entry of entries) {
    if (entry.type !== "message") continue;
    keep += estimateTokens(entry.message);
    if (entry.message.role === "user") break;
  }
  const shortened = keep > 0 && keep < settings.keepRecentTokens;
  if (shortened) await harness.setCompactionSettings({ ...settings, keepRecentTokens: keep }, BACKGROUND_CONTEXT);
  try {
    if (!await driveCompaction(state, focus?.trim(), fixed, options)) return false;
    if (measured) {
      const checkpoint = await lane.findEntry({ type: "compaction" }, BACKGROUND_CONTEXT);
      const usage = contextUsage(checkpoint ? [checkpoint] : [], selected.model, autoCompactWindow, fixed);
      if (usage) measured(usage);
    }
    return true;
  } finally {
    if (shortened) await harness.setCompactionSettings(settings, BACKGROUND_CONTEXT);
  }
}

/**
 * Admits and drives the native operation, so cancellation can address it while its model request runs.
 * @param state - Configured conversation.
 * @param customInstructions - What to preserve.
 * @param fixed - Cost of the instruction and tools.
 * @param options - Cancellation and progress.
 * @returns Whether a checkpoint was committed.
 */
async function driveCompaction(state: PiSessionState, customInstructions: string | undefined, fixed: () => number,
  { signal, onCompaction }: QuireAiPiCompactOptions): Promise<boolean> {
  if (signal?.aborted) return false;
  const { lane } = state;
  const admission = await lane.accept({ kind: "compaction", ...(customInstructions ? { customInstructions } : {}) }, BACKGROUND_CONTEXT);
  if (!admission.ok) return false;
  const { operationId } = admission.value;
  const progress = observeCompaction(state, operationId, fixed, change => onCompaction?.(change));
  /** Requests durable cancellation; the drive below settles with it. */
  const cancel = () => { void lane.requestAbort(operationId, BACKGROUND_CONTEXT).catch(() => undefined); };
  signal?.addEventListener("abort", cancel, { once: true });
  // A caller may cancel while the admission transaction is committing.
  if (signal?.aborted) cancel();
  try {
    const driven = await lane.drive({ operationId, waitForRetry: true }, BACKGROUND_CONTEXT);
    await progress.settled();
    const status = driven.ok && driven.value.kind === "settled" ? driven.value.outcome.status : "failed";
    if (status === "completed") return true;
    if (status === "failed" && !signal?.aborted) {
      throw new QuireAiPiError("provider-failed", "The summary could not be completed. The original conversation is intact.");
    }
    return false;
  } finally {
    signal?.removeEventListener("abort", cancel);
    progress.dispose();
  }
}
