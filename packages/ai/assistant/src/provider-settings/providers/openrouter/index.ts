import type { QuireAiProviderPlugin } from "../../types";
import { quireAiProviderLogos } from "../logos";
import { signInWithOpenRouter } from "./sign-in";

/** Options of the OpenRouter provider plugin. */
export interface QuireAiOpenRouterProviderOptions {
  /** Fetch implementation for the key exchange. */
  readonly fetch?: typeof fetch | undefined;
}

/**
 * OpenRouter as a provider plugin: one key reaches the models of many providers, and people who would rather not create
 * a key can sign in with their OpenRouter account; usage is billed to that account.
 * @param options - Fetch override.
 * @returns Provider plugin to add to the settings' `providers`.
 */
export function quireAiOpenRouterProvider(options: QuireAiOpenRouterProviderOptions = {}): QuireAiProviderPlugin {
  return Object.freeze({
    id: "openrouter", logo: quireAiProviderLogos.openrouter, label: "OpenRouter", providerLabel: "OpenRouter", protocol: "openai-completions", baseUrl: "https://openrouter.ai/api/v1",
    authScheme: "bearer", model: "openrouter/auto", contextWindowTokens: 128_000, thinkingLevel: "off", keyUrl: "https://openrouter.ai/settings/keys",
    signIn: async ({ ownerDocument }: { readonly ownerDocument: Document }) => ({ apiKey: await signInWithOpenRouter(ownerDocument, options.fetch) })
  } satisfies QuireAiProviderPlugin);
}

export { QuireAiSignInError } from "./flow";
