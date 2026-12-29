import type { QuireAiProviderModelInfo } from "../catalog";
import type { QuireAiBrowserModelDraft, QuireAiProviderAuthScheme, QuireAiProviderPlugin, QuireAiProviderProtocol } from "../types";

/** One provider as the settings list shows it: the models that share a connection, and the plugin it came from. */
export interface QuireAiProviderEntry {
  /** Stable key of the shared connection. */
  readonly key: string;
  /** Name people see. */
  readonly label: string;
  /** Plugin whose address the models use, if any. */
  readonly plugin?: QuireAiProviderPlugin | undefined;
  /** The provider's model configurations, in configured order. */
  readonly profiles: readonly QuireAiBrowserModelDraft[];
}

/** Editable form of one provider: its connection and the models to keep. */
export interface QuireAiProviderEdit {
  /** Provider name. */
  label: string;
  /** API protocol. */
  protocol: QuireAiProviderProtocol;
  /** API address. */
  baseUrl: string;
  /** Header the key is sent in. */
  authScheme: QuireAiProviderAuthScheme;
  /** API key; may be a host mask in managed settings. */
  apiKey: string;
  /** Session credentials must never be persisted. */
  sessionOnly?: boolean | undefined;
  /** Models to keep, in order. */
  models: QuireAiProviderModelInfo[];
}

/** Outcome of the latest model list request of one provider in this session. */
export type QuireAiProviderCheck =
  | {
      /** The request is running. */
      readonly status: "testing";
    }
  | {
      /** The provider answered with its models. */
      readonly status: "connected";
      /** Models the provider offers. */
      readonly models: readonly QuireAiProviderModelInfo[];
    }
  | {
      /** The request failed. */
      readonly status: "error";
      /** Sentence people can act on. */
      readonly message: string;
    };
