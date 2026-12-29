import type { CompactionSettings } from "@earendil-works/pi-agent-core";
import type { Api, Model } from "@earendil-works/pi-ai";
import { quireAiCompactionBoundary } from "@quirekit/ai-runtime";

/**
 * Expresses the shared compaction boundary in Pi's settings.
 * @param model - Currently selected provider model.
 * @param workingWindow - Usable context including one model output; the model's own limit when absent.
 * @returns Native Pi settings that fit both small and large context windows.
 */
export function modelCompactionSettings(model: Model<Api>, workingWindow?: number): CompactionSettings {
  const { compactAt, keepRecent } = quireAiCompactionBoundary({ window: model.contextWindow, maxOutput: model.maxTokens, usable: workingWindow });
  // Pi tests its trigger against the physical window, so the unused part of it counts as reserve.
  return { enabled: true, reserveTokens: model.contextWindow - compactAt, keepRecentTokens: keepRecent };
}
