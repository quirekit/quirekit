import { quireAiBuiltinProviders } from "./providers/builtin";
import type { QuireAiBrowserModelDraft, QuireAiProviderPreset } from "./types";

/** Editable presets of the built-in provider plugins, kept for hosts that read presets directly. */
export const quireAiProviderPresets: readonly QuireAiProviderPreset[] = quireAiBuiltinProviders;

/**
 * Creates one editable profile from a built-in preset.
 *
 * @param preset - Built-in provider defaults.
 * @param id - Stable profile identity owned by the settings document.
 * @returns Editable profile with safe context headroom.
 */
export function createQuireAiProfileFromPreset(
  preset: QuireAiProviderPreset,
  id = `profile-${preset.id}`
): QuireAiBrowserModelDraft {
  return {
    id,
    protocol: preset.protocol,
    baseUrl: preset.baseUrl,
    authScheme: preset.authScheme,
    apiKey: "",
    model: preset.model,
    providerLabel: preset.providerLabel,
    maxOutputTokens: 32_768,
    contextWindowTokens: preset.contextWindowTokens,
    contextBudgetPercent: 70,
    thinkingLevel: preset.thinkingLevel
  };
}

/**
 * Resolves one built-in preset by identity.
 *
 * @param id - Preset identity selected by the user.
 * @returns Matching preset or undefined.
 */
export function findQuireAiProviderPreset(
  id: string
): QuireAiProviderPreset | undefined {
  return quireAiProviderPresets.find(preset => preset.id === id);
}
