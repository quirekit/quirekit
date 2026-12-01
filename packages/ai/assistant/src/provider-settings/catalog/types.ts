import type { QuireAiBrowserModelDraft } from "../types";

/** One model a provider offers, as its model list reports it. */
export interface QuireAiProviderModelInfo {
  /** Model id to send in requests. */
  readonly id: string;
  /** Display name, when the provider gives one. */
  readonly label?: string | undefined;
  /** Context window in tokens, when the provider reports it. */
  readonly contextWindowTokens?: number | undefined;
  /** Whether the model reads images, when the provider reports it. */
  readonly vision?: boolean | undefined;
}

/** Configured models that share one connection: same protocol, address, authentication and key. */
export interface QuireAiProviderGroup {
  /** Stable key of the shared connection. */
  readonly key: string;
  /** Provider name people see. */
  readonly label: string;
  /** The group's model configurations, in configured order. */
  readonly profiles: readonly QuireAiBrowserModelDraft[];
}
