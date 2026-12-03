import type { QuireAiProviderPlugin } from "../../types";
import { quireAiProviderLogos } from "../logos";
import { signInWithOpenRouter } from "./sign-in";
import type { QuireAiOpenRouterProviderOptions } from "./types";

/**
 * Registers OpenRouter's model catalog and optional account sign-in.
 * @param options - Fetch override for the key exchange.
 * @returns A provider plugin for the shared settings.
 */
export function quireAiOpenRouterProvider(options: QuireAiOpenRouterProviderOptions = {}): QuireAiProviderPlugin {
  return Object.freeze({
    id: "openrouter", logo: quireAiProviderLogos.openrouter, label: "OpenRouter", providerLabel: "OpenRouter", protocol: "openai-completions", baseUrl: "https://openrouter.ai/api/v1",
    authScheme: "bearer", model: "openrouter/auto", contextWindowTokens: 128_000, thinkingLevel: "off", keyUrl: "https://openrouter.ai/settings/keys",
    signIn: async ({ ownerDocument }: { readonly ownerDocument: Document }) => ({ apiKey: await signInWithOpenRouter(ownerDocument, options.fetch) })
  } satisfies QuireAiProviderPlugin);
}
