import type { QuireAiBrowserModelDraft, QuireAiProviderPlugin } from "../types";

/** @param url - API address. @returns It without a trailing slash, for comparison. */
const normalized = (url: string) => url.trim().replace(/\/+$/, "").toLowerCase();

/**
 * Finds the provider plugin a configured model was made from, by its API address.
 * @param providers - Offered plugins.
 * @param profile - Model configuration.
 * @returns The plugin, or undefined for a custom address.
 */
export function findQuireAiProviderForProfile(providers: readonly QuireAiProviderPlugin[], profile: Pick<QuireAiBrowserModelDraft, "baseUrl"> & { readonly providerLabel?: string }): QuireAiProviderPlugin | undefined {
  const address = normalized(profile.baseUrl);
  if (profile.providerLabel === "Open WebUI") return providers.find(provider => provider.id === "open-webui");
  if (!address) return undefined;
  return providers.find(provider => normalized(provider.baseUrl) === address);
}
