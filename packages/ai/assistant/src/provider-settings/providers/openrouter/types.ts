/** Options of the OpenRouter provider plugin. */
export interface QuireAiOpenRouterProviderOptions {
  /** Fetch implementation for the key exchange. */
  readonly fetch?: typeof fetch | undefined;
}
