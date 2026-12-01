import type { QuireAiBrowserModelDraft, QuireAiProviderPlugin } from "../types";

/** @param url - API address. @returns It without a trailing slash, for comparison. */
const normalized = (url: string) => url.trim().replace(/\/+$/, "").toLowerCase();

/**
 * Finds the provider plugin a configured model was made from, by its API address.
 * @param providers - Offered plugins.
 * @param profile - Model configuration.
 * @returns The plugin, or undefined for a custom address.
 */
export function findQuireAiProviderForProfile(providers: readonly QuireAiProviderPlugin[], profile: Pick<QuireAiBrowserModelDraft, "baseUrl">): QuireAiProviderPlugin | undefined {
  const address = normalized(profile.baseUrl);
  return providers.find(provider => normalized(provider.baseUrl) === address);
}
