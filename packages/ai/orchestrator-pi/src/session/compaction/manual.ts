import { estimateTokens } from "@earendil-works/pi-agent-core";
import { BACKGROUND_CONTEXT } from "@earendil-works/pi-agent-core/harness/context";
import { QuireAiPiError } from "../../errors";
import type { QuireAiPiContextUsage, QuireAiPiModelRuntime } from "../../types";
import type { PiSessionController } from "../types";
import { contextUsage, fixedTokens } from "./pressure";

/**
 * Compact a conversation at an explicit user boundary. For short histories Pi's usual tail budget would keep
 * every message and summarize an empty prefix. Retain the latest turn and restore native settings afterwards.
 * @param sessions - Idle conversation owner.
 * @param focus - Optional user instructions on what to preserve.
 * @param runtime - Model selected for the manual request.
 * @param measured - Optional recipient of the new, estimated context size.
 * @returns Whether Pi committed a checkpoint.
 */
export async function compactConversation(sessions: PiSessionController, focus?: string, runtime?: QuireAiPiModelRuntime,
  measured?: (context: QuireAiPiContextUsage) => void): Promise<boolean> {
  const { harness, lane } = await sessions.configure(runtime);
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
    const customInstructions = focus?.trim();
    const result = await lane.compact(customInstructions ? { customInstructions } : undefined, BACKGROUND_CONTEXT);
    if (!result.ok) return false;
    if (result.value.compaction.status === "failed") {
      throw new QuireAiPiError("provider-failed", "The summary could not be completed. The original conversation is intact.");
    }
    if (result.value.compaction.status !== "completed") return false;
    if (measured) {
      const checkpoint = await lane.findEntry({ type: "compaction" }, BACKGROUND_CONTEXT);
      const { runtime: selected, systemPrompt, autoCompactWindow } = sessions.helperBase();
      const tools = await harness.getTools(BACKGROUND_CONTEXT);
      const usage = contextUsage(checkpoint ? [checkpoint] : [], selected.model, autoCompactWindow,
        () => fixedTokens(systemPrompt, tools));
      if (usage) measured(usage);
    }
    return true;
  } finally {
    if (shortened) await harness.setCompactionSettings(settings, BACKGROUND_CONTEXT);
  }
}
