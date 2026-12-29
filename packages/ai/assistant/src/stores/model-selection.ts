import type { AiChatContextLimit, AiChatModelSelectionStore, AiChatThinkingLevel } from "@quirekit/ai-chat/session";

const modelSelectionStorageKey = "quirekit.ai.selected-model.v1";
const pinnedModelsStorageKey = "quirekit.ai.pinned-models.v1";
const thinkingLevelsStorageKey = "quirekit.ai.thinking-levels.v1";
const contextLimitsStorageKey = "quirekit.ai.context-limits.v1";
const thinkingLevels: readonly AiChatThinkingLevel[] = ["off", "high", "max"];

/** @param id - Stored model id. @returns Whether it is a plausible id. */
const validId = (id: unknown): id is string => typeof id === "string" && id.length > 0 && id.length <= 160;

/**
 * @param storage - Browser-local storage.
 * @param key - Storage key.
 * @returns The parsed JSON value, or undefined when it is missing or unreadable.
 */
function readJson(storage: Storage, key: string): unknown {
  try { const text = storage.getItem(key); return text === null ? undefined : JSON.parse(text) as unknown; } catch { return undefined; }
}

/**
 * Creates browser persistence for the selected model, the pinned models, and the thinking level and usable context chosen for each model.
 *
 * @param storage - Browser-local storage authority.
 * @returns Fail-soft model selection store.
 */
export function createQuireAiModelSelectionStore(
  storage: Storage
): AiChatModelSelectionStore {
  return Object.freeze({
    async loadSelectedModelId() {
      const value = storage.getItem(modelSelectionStorageKey)?.trim();
      return validId(value) ? value : undefined;
    },
    async saveSelectedModelId(modelId: string) {
      if (validId(modelId)) storage.setItem(modelSelectionStorageKey, modelId);
    },
    async loadPinnedModelIds() {
      const value = readJson(storage, pinnedModelsStorageKey);
      return Array.isArray(value) ? value.filter(validId).slice(0, 50) : undefined;
    },
    async savePinnedModelIds(ids: readonly string[]) {
      storage.setItem(pinnedModelsStorageKey, JSON.stringify(ids.filter(validId).slice(0, 50)));
    },
    async loadThinkingLevels() {
      const value = readJson(storage, thinkingLevelsStorageKey);
      if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
      return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, AiChatThinkingLevel] =>
        validId(entry[0]) && thinkingLevels.includes(entry[1] as AiChatThinkingLevel)));
    },
    async saveThinkingLevels(levels: Readonly<Record<string, AiChatThinkingLevel>>) {
      storage.setItem(thinkingLevelsStorageKey, JSON.stringify(levels));
    },
    async loadContextLimits() {
      const value = readJson(storage, contextLimitsStorageKey);
      if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
      return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, AiChatContextLimit] =>
        validId(entry[0]) && (entry[1] === "model" || Number.isSafeInteger(entry[1]) && entry[1] > 0)));
    },
    async saveContextLimits(limits: Readonly<Record<string, AiChatContextLimit>>) {
      storage.setItem(contextLimitsStorageKey, JSON.stringify(limits));
    }
  });
}
