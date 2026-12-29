import type { AiChatModelDescriptor } from "../../types";

/** Models shown under one heading of the model menu. */
export interface ModelGroup {
  /** Group identity. */
  readonly id: string;
  /** Whether this is the favorites group. */
  readonly pinned: boolean;
  /** Provider name of a provider group. */
  readonly provider: string;
  /** Models in display order. */
  readonly models: readonly AiChatModelDescriptor[];
}

/**
 * Groups the model menu: favorites first in the order they were pinned, then the other models by provider, providers and
 * models keeping the configured order.
 * @param models - Configured models.
 * @param pinned - Favorite model ids, in order.
 * @returns Non-empty groups.
 */
export function groupModels(models: readonly AiChatModelDescriptor[], pinned: readonly string[]): ModelGroup[] {
  const favorites = pinned.map(id => models.find(model => model.id === id)).filter((model): model is AiChatModelDescriptor => model !== undefined);
  const providers = new Map<string, AiChatModelDescriptor[]>();
  for (const model of models) {
    if (pinned.includes(model.id)) continue;
    providers.set(model.provider, [...providers.get(model.provider) ?? [], model]);
  }
  return [
    ...(favorites.length ? [{ id: "pinned", pinned: true, provider: "", models: favorites }] : []),
    ...[...providers].map(([provider, items]) => ({ id: `provider:${provider}`, pinned: false, provider, models: items }))
  ];
}
