import { loadQuireAiProviderSettings, saveQuireAiProviderSettings } from "./storage";
import type { CreateQuireAiProviderSettingsOptions, QuireAiProviderSettingsDraft, QuireAiResolvedProviderConnection } from "./types";
import { validateQuireAiProviderSettings } from "./validate";

/**
 * Both settings dialogs validate before persisting and reconnect just once on close.
 * @param options - Local or managed store, initial Host and active connections.
 * @returns Settings shared by the editor and its model picker.
 */
export function createQuireAiProviderState(options: CreateQuireAiProviderSettingsOptions) {
  const loaded = options.persistence
    ? { draft: options.persistence.initialDraft, configured: true }
    : loadQuireAiProviderSettings(options.storage, options.defaultHostUrl);
  let initialDraft = loaded.draft;
  let connection = resolveInitialConnection(
    loaded.configured,
    initialDraft,
    options.defaultHostUrl
  );
  let changed = false;
  return {
    ownerDocument: options.ownerDocument,
    managed: options.persistence ? options.persistence.scope ?? "team" : undefined,
    description: options.persistence?.description,
    providers: options.providers,
    get connection() { return connection; },
    get draft() { return initialDraft; },
    /** @param draft - Complete edited configuration. @returns Validated, stored settings. */
    async save(draft: QuireAiProviderSettingsDraft) {
      const validated = validateQuireAiProviderSettings(draft);
      if (options.persistence) await options.persistence.save(validated);
      else saveQuireAiProviderSettings(options.storage, validated);
      initialDraft = validated;
      changed = true;
      connection = resolveInitialConnection(true, validated, options.defaultHostUrl);
      return validated;
    },
    /** Wait until all provider edits are complete before reconnecting. */
    close() {
      if (changed) { changed = false; options.reconnect(); }
    }
  };
}

/**
 * Resolves the current page connection without treating the Host as mandatory.
 *
 * @param configured - Whether the user explicitly saved settings.
 * @param draft - Loaded settings and credential.
 * @param defaultHostUrl - Existing application Host fallback.
 * @returns Browser-direct, Host, or local validation connection.
 */
export function resolveInitialConnection(
  configured: boolean,
  draft: QuireAiProviderSettingsDraft,
  defaultHostUrl: string
): QuireAiResolvedProviderConnection {
  if (!configured) {
    return defaultHostUrl.trim().length === 0
      ? { mode: "local" }
      : { mode: "host", hostUrl: defaultHostUrl };
  }
  try {
    const validated = validateQuireAiProviderSettings(draft);
    if (validated.mode === "browser") {
      return {
        mode: "browser",
        catalog: {
          defaultProfileId: validated.defaultProfileId,
          profiles: validated.profiles.map((profile) => ({
            id: profile.id,
            protocol: profile.protocol,
            baseUrl: profile.baseUrl,
            authScheme: profile.authScheme,
            sessionOnly: profile.sessionOnly,
            apiKey: profile.apiKey,
            model: profile.model,
            providerLabel: profile.providerLabel,
            maxOutputTokens: profile.maxOutputTokens,
            contextWindowTokens: profile.contextWindowTokens,
            contextBudgetPercent: profile.contextBudgetPercent,
            thinkingLevel: profile.thinkingLevel,
            ...(profile.vision !== undefined && { vision: profile.vision })
          }))
        }
      };
    }
    if (validated.mode === "host") {
      return { mode: "host", hostUrl: validated.hostUrl };
    }
    return { mode: "local" };
  } catch {
    return { mode: "local" };
  }
}
