import type { QuireAiBrowserModelDraft } from "../types";
import type { QuireAiProviderGroup, QuireAiProviderModelInfo } from "./types";

/** @param profile - Connection of a model configuration. @returns Its key, shared by every model reached the same way. */
export function quireAiProviderKey(profile: Pick<QuireAiBrowserModelDraft, "protocol" | "baseUrl" | "authScheme" | "apiKey">): string {
  return [profile.protocol, profile.baseUrl.trim().replace(/\/+$/, ""), profile.authScheme, profile.apiKey].join("\n");
}

/**
 * Groups model configurations by the connection they share, so settings show one card per provider while each model
 * keeps its own stored configuration.
 * @param profiles - Configured models.
 * @returns Provider groups in the order their first model was configured.
 */
export function groupQuireAiProfiles(profiles: readonly QuireAiBrowserModelDraft[]): QuireAiProviderGroup[] {
  const groups = new Map<string, QuireAiBrowserModelDraft[]>();
  for (const profile of profiles) {
    const key = quireAiProviderKey(profile);
    groups.set(key, [...groups.get(key) ?? [], profile]);
  }
  return [...groups].map(([key, items]) => ({ key, label: items[0]!.providerLabel || items[0]!.baseUrl, profiles: items }));
}

/**
 * Adds a model the provider offers, reached the same way as the group's models.
 * @param base - A model of the provider, whose connection and limits the new one copies.
 * @param model - The offered model.
 * @param id - Profile id unique in the settings.
 * @returns The new model configuration.
 */
export function profileForProviderModel(base: QuireAiBrowserModelDraft, model: QuireAiProviderModelInfo, id: string): QuireAiBrowserModelDraft {
  const { vision: _vision, ...connection } = base;
  return { ...connection, id, model: model.id, ...(model.contextWindowTokens ? { contextWindowTokens: model.contextWindowTokens } : {}),
    ...(model.vision === undefined ? {} : { vision: model.vision }) };
}
