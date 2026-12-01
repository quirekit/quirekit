import { resolveAiChatSelectedModel } from "../model-selection";
import type { AiChatModelDescriptor, AiChatThinkingLevel, AiChatWorkspaceOptions } from "../types";
import { publish } from "./state";
import type { ChatState } from "./types";

/** Model choices of one controller: the selected model, its thinking level, and the pinned models. */
export interface ChatModelPreferences {
  /** Loads the stored selection, pins and remembered levels; a newer choice made meanwhile wins. */
  restore(): Promise<void>;
  /** @param id - Model to select; its remembered thinking level comes with it. */
  select(id: string): void;
  /** @param level - Thinking level for the selected model. */
  selectThinkingLevel(level: AiChatThinkingLevel): void;
  /** @param id - Model. @param pinned - Whether it stays on top of the menu. */
  pin(id: string, pinned: boolean): void;
  /** Selects the next pinned model, or the next model when none is pinned. */
  cycle(): void;
  /**
   * Shows a stored conversation's model without making it the default for new conversations.
   * @param id - Model the conversation used; one no longer configured keeps the current selection.
   * @param level - Thinking level the conversation used.
   */
  apply(id: string | undefined, level: AiChatThinkingLevel | undefined): void;
  /** Marks a user choice, so a slower restore does not overwrite it. */
  touch(): void;
}

/**
 * A level can be chosen only for a model that reasons and whose connection takes the level per request, which a
 * configured `thinkingLevel` signals; a Host profile fixes its own.
 * @param model - Model descriptor.
 * @param remembered - Level last chosen for it.
 * @returns The level a request uses, or undefined when the model has none to choose.
 */
export function chatThinkingLevelFor(model: AiChatModelDescriptor, remembered: AiChatThinkingLevel | undefined): AiChatThinkingLevel | undefined {
  if (!model.capabilities.reasoning || model.thinkingLevel === undefined) return undefined;
  return remembered ?? model.thinkingLevel;
}

/**
 * Binds model choices to the snapshot and the host's preference store.
 * @param state - Controller internals.
 * @param options - Workspace options with the store.
 * @returns Model preferences.
 */
export function bindChatModelPreferences(state: ChatState, options: AiChatWorkspaceOptions): ChatModelPreferences {
  const store = options.modelSelectionStore;
  const models = state.snapshot.models;
  let levels: Record<string, AiChatThinkingLevel> = {};
  let revision = 0;
  /** @param run - Store write, kept off the caller's path and never failing it. */
  const write = (run: () => unknown) => { void Promise.resolve().then(run).catch(() => undefined); };
  /** @param id - Model to show. @param level - Level to show, defaulting to the one remembered for the model. */
  const show = (id: string, level?: AiChatThinkingLevel) => {
    const model = resolveAiChatSelectedModel(models, id);
    publish(state, { selectedModelId: model.id, thinkingLevel: chatThinkingLevelFor(model, level ?? levels[model.id]) });
  };
  const preferences: ChatModelPreferences = {
    async restore() {
      const at = revision;
      const [selected, pinned, remembered] = await Promise.allSettled([
        Promise.resolve().then(() => store?.loadSelectedModelId()),
        Promise.resolve().then(() => store?.loadPinnedModelIds?.()),
        Promise.resolve().then(() => store?.loadThinkingLevels?.())
      ]);
      if (remembered.status === "fulfilled" && remembered.value) levels = { ...remembered.value, ...levels };
      if (pinned.status === "fulfilled" && pinned.value && at === revision) {
        publish(state, { pinnedModelIds: pinned.value.filter(id => models.some(model => model.id === id)) });
      }
      if (state.destroyed || state.snapshot.pending || at !== revision) return;
      show(selected.status === "fulfilled" && selected.value !== undefined ? selected.value : state.snapshot.selectedModelId);
    },
    select(id) {
      revision += 1;
      show(id);
      write(() => store?.saveSelectedModelId(state.snapshot.selectedModelId));
    },
    selectThinkingLevel(level) {
      const model = resolveAiChatSelectedModel(models, state.snapshot.selectedModelId);
      if (chatThinkingLevelFor(model, level) === undefined) return;
      revision += 1;
      levels = { ...levels, [model.id]: level };
      publish(state, { thinkingLevel: level });
      write(() => store?.saveThinkingLevels?.(levels));
    },
    pin(id, pinned) {
      revision += 1;
      const rest = state.snapshot.pinnedModelIds.filter(item => item !== id);
      const pinnedModelIds = pinned && models.some(model => model.id === id) ? [...rest, id] : rest;
      publish(state, { pinnedModelIds });
      write(() => store?.savePinnedModelIds?.(pinnedModelIds));
    },
    cycle() {
      const ring = state.snapshot.pinnedModelIds.length > 0 ? state.snapshot.pinnedModelIds : models.map(model => model.id);
      if (ring.length === 0) return;
      const next = ring[(ring.indexOf(state.snapshot.selectedModelId) + 1) % ring.length]!;
      preferences.select(next);
    },
    apply(id, level) {
      if (id === undefined || !models.some(model => model.id === id)) return;
      revision += 1;
      show(id, level);
    },
    touch() { revision += 1; }
  };
  return preferences;
}
