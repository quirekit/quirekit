import type { CompactionSettings } from "@earendil-works/pi-agent-core";
import type { Api, Model } from "@earendil-works/pi-ai";

/**
 * Scales native compaction headroom to the current model's context window.
 * @param model - Currently selected provider model.
 * @param workingWindow - Optional smaller automatic window, including output space.
 * @returns Native Pi settings that fit both small and large context windows.
 */
export function modelCompactionSettings(model: Model<Api>, workingWindow?: number): CompactionSettings {
  const headroom = Math.min(16_384, Math.floor(model.contextWindow / 4));
  // Pi tests its trigger against the physical window. Keep the independent summary limit below.
  const target = workingWindow !== undefined && workingWindow < model.contextWindow ? workingWindow - model.maxTokens : 0;
  const keepRecentTokens = Math.min(20_000, Math.floor(model.contextWindow / 3));
  return {
    enabled: true,
    reserveTokens: target > keepRecentTokens + headroom ? Math.max(model.contextWindow - target, headroom) : headroom,
    keepRecentTokens
  };
}
