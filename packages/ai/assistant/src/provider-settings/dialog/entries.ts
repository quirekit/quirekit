import { groupQuireAiProfiles } from "../catalog";
import { findQuireAiProviderForProfile } from "../providers";
import type { QuireAiBrowserModelDraft, QuireAiProviderPlugin, QuireAiProviderSettingsDraft } from "../types";
import type { QuireAiProviderEdit, QuireAiProviderEntry } from "./types";

/**
 * Lists configured providers: models that share a connection form one provider, named after the plugin it came from.
 * @param profiles - Configured models.
 * @param plugins - Offered provider plugins.
 * @returns Providers in the order their first model was configured.
 */
export function quireAiProviderEntries(profiles: readonly QuireAiBrowserModelDraft[], plugins: readonly QuireAiProviderPlugin[]): QuireAiProviderEntry[] {
  return groupQuireAiProfiles(profiles).map(group => {
    const plugin = findQuireAiProviderForProfile(plugins, group.profiles[0]!);
    return { key: group.key, label: group.profiles[0]!.providerLabel || plugin?.label || group.label, plugin, profiles: group.profiles };
  });
}

/** @param entry - Configured provider. @returns Its editable form. */
export function editOfEntry(entry: QuireAiProviderEntry): QuireAiProviderEdit {
  const first = entry.profiles[0]!;
  return { label: entry.label, protocol: first.protocol, baseUrl: first.baseUrl, authScheme: first.authScheme, ...(first.sessionOnly ? { sessionOnly: true } : {}), apiKey: first.apiKey,
    models: entry.profiles.map(profile => ({ id: profile.model, contextWindowTokens: profile.contextWindowTokens })) };
}

/** @param plugin - Provider to add. @returns A new provider form with the plugin's address and starting model. */
export function editOfPlugin(plugin: QuireAiProviderPlugin): QuireAiProviderEdit {
  return { label: plugin.providerLabel, protocol: plugin.protocol, baseUrl: plugin.baseUrl, authScheme: plugin.authScheme, apiKey: "",
    models: plugin.model ? [{ id: plugin.model, contextWindowTokens: plugin.contextWindowTokens }] : [] };
}

/** @returns A blank form for an OpenAI-compatible address. */
export function customEdit(): QuireAiProviderEdit {
  return { label: "", protocol: "openai-completions", baseUrl: "", authScheme: "bearer", apiKey: "", models: [] };
}

/**
 * Writes one provider's form back as model configurations; models it already had keep their id and limits.
 * @param draft - Current settings.
 * @param entry - Provider being edited; undefined when adding.
 * @param edit - The form.
 * @param plugin - Plugin the provider comes from, for the limits of new models.
 * @returns Settings with the provider replaced in place, or appended. Saving a provider with a key leaves the Host,
 * since filling in a key asks for that provider's models.
 */
export function applyProviderEdit(draft: QuireAiProviderSettingsDraft, entry: QuireAiProviderEntry | undefined, edit: QuireAiProviderEdit,
  plugin?: QuireAiProviderPlugin): QuireAiProviderSettingsDraft {
  const own = new Set(entry?.profiles.map(profile => profile.id));
  const ids = new Set(draft.profiles.filter(profile => !own.has(profile.id)).map(profile => profile.id));
  const template = entry?.profiles[0];
  const label = edit.label.trim() || plugin?.providerLabel || hostname(edit.baseUrl);
  const profiles = edit.models.map((model): QuireAiBrowserModelDraft => {
    const kept = entry?.profiles.find(profile => profile.model === model.id);
    const contextWindowTokens = kept?.contextWindowTokens ?? model.contextWindowTokens ?? plugin?.contextWindowTokens ?? 128_000;
    const id = kept?.id ?? uniqueId(ids, model.id);
    ids.add(id);
    return {
      id, protocol: edit.protocol, baseUrl: edit.baseUrl.trim(), authScheme: edit.authScheme, ...(edit.sessionOnly ? { sessionOnly: true } : {}), apiKey: edit.apiKey.trim(), model: model.id, providerLabel: label,
      contextWindowTokens,
      // Output must leave room in the context window, so small windows get a proportional budget.
      maxOutputTokens: kept?.maxOutputTokens ?? Math.max(1_024, Math.min(template?.maxOutputTokens ?? 32_768, Math.floor(contextWindowTokens / 2))),
      contextBudgetPercent: kept?.contextBudgetPercent ?? template?.contextBudgetPercent ?? 70,
      thinkingLevel: kept?.thinkingLevel ?? template?.thinkingLevel ?? plugin?.thinkingLevel ?? "off"
    };
  });
  const at = entry === undefined ? -1 : draft.profiles.findIndex(profile => own.has(profile.id));
  const rest = draft.profiles.filter(profile => !own.has(profile.id));
  const next = at < 0 ? [...rest, ...profiles] : [...rest.slice(0, at), ...profiles, ...rest.slice(at)];
  return settle(edit.apiKey.trim() === "" ? draft : disconnectQuireAiHost(draft), next, profiles[0]?.id);
}

/** @param draft - Current settings. @param entry - Provider to remove. @returns Settings without its models. */
export function removeProviderEntry(draft: QuireAiProviderSettingsDraft, entry: QuireAiProviderEntry): QuireAiProviderSettingsDraft {
  const own = new Set(entry.profiles.map(profile => profile.id));
  return settle(draft, draft.profiles.filter(profile => !own.has(profile.id)));
}

/** @param draft - Current settings. @param hostUrl - Host address. @returns Settings connected through the Host. */
export function connectQuireAiHost(draft: QuireAiProviderSettingsDraft, hostUrl: string): QuireAiProviderSettingsDraft {
  return { ...draft, mode: "host", hostUrl: hostUrl.trim() };
}

/** @param draft - Current settings. @returns Settings back on their own providers, or disconnected without any. */
export function disconnectQuireAiHost(draft: QuireAiProviderSettingsDraft): QuireAiProviderSettingsDraft {
  return { ...draft, mode: draft.profiles.length > 0 ? "browser" : "local" };
}

/**
 * Keeps the mode and default model consistent with the models left.
 * @param draft - Settings before the change.
 * @param profiles - Models after the change.
 * @param added - First model of a provider just added, the default when there was none.
 * @returns Settings with a valid default.
 */
function settle(draft: QuireAiProviderSettingsDraft, profiles: QuireAiBrowserModelDraft[], added?: string): QuireAiProviderSettingsDraft {
  const mode = draft.mode === "host" ? "host" : profiles.length > 0 ? "browser" : "local";
  const defaultProfileId = profiles.some(profile => profile.id === draft.defaultProfileId) ? draft.defaultProfileId : added ?? profiles[0]?.id ?? "";
  return { ...draft, mode, profiles, defaultProfileId };
}

/** @param ids - Ids in use. @param model - Model id. @returns A profile id not in use. */
function uniqueId(ids: ReadonlySet<string>, model: string): string {
  const stem = `profile-${model.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "model"}`;
  let id = stem;
  for (let suffix = 2; ids.has(id); suffix += 1) id = `${stem}-${suffix}`;
  return id;
}

/** @param url - API address. @returns Its host name, or the address itself when it does not parse. */
function hostname(url: string): string {
  try { return new URL(url).hostname; } catch { return url.trim(); }
}
