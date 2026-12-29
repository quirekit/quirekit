import type { AiChatModelDescriptor, AiChatProviderStatus, AiChatResponderRequest } from "@quirekit/ai-chat/session";
import type { QuireAiPiHostHeaderResolver, QuireAiPiModelRuntime, QuireAiPiStreamWorker } from "@quirekit/ai-orchestrator-pi";
import type { QuireAiModelPort } from "@quirekit/ai-runtime";
import type { CreateQuireAiProviderSettingsOptions, QuireAiBrowserProviderCatalog } from "../provider-settings/types";

/** Resolves the Pi model runtime for the model selected in a request. */
export type QuireAiRuntimeResolver = (request: AiChatResponderRequest) => QuireAiPiModelRuntime | Promise<QuireAiPiModelRuntime>;

/** Where models come from: a browser-direct catalog, an AI Host, or neither. */
export interface QuireAiModelConnectionOptions {
  /** AI Host base URL; empty keeps the assistant disconnected. */
  readonly hostUrl?: string | undefined;
  /** Browser-direct model catalog; takes precedence over the Host. */
  readonly browserCatalog?: QuireAiBrowserProviderCatalog | undefined;
  /** Fetch implementation for tests or an application gateway. */
  readonly fetch?: typeof globalThis.fetch | undefined;
  /** Lazy resolver for application authentication headers sent to the Host. */
  readonly getHeaders?: QuireAiPiHostHeaderResolver | undefined;
  /**
   * Where model answers stream: a Worker started on the first model call by default, so long answers do not block
   * the page; a Worker the host shares between connections; or false to stream on the page.
   */
  readonly streamWorker?: QuireAiPiStreamWorker | false | undefined;
}

/** Models a workspace offers and how to reach them. */
export interface QuireAiModelConnection {
  /** Initially selected model. */
  readonly primaryModel: AiChatModelDescriptor;
  /** Other configured models. */
  readonly availableModels?: readonly AiChatModelDescriptor[] | undefined;
  /** Model runtime resolver; absent while no model is connected. */
  readonly resolveAgentRuntime?: QuireAiRuntimeResolver | undefined;
  /** @param modelId - Selected configured model.
   * @param effort - Short page tasks can use the lowest supported Host reasoning effort without changing conversation settings.
   * @returns A completion port for a scoped function or transform.
   */
  resolveModelPort?(modelId: string, effort?: "minimal"): QuireAiModelPort;
  /** Safe visible connection state. */
  readonly providerStatus: AiChatProviderStatus;
}

/** Runtime sources used to resolve the AI Host URL. */
export interface QuireAiHostUrlSources {
  /** Current browser query string, including or excluding the leading question mark. */
  readonly search: string;
  /** Optional build-time fallback supplied by the embedding application. */
  readonly environmentHostUrl?: string | undefined;
  /** Optional application gateway fallback used only when explicitly supplied. */
  readonly defaultHostUrl?: string | undefined;
}

/** One page shares a lazily resolved model catalog across document and task panels. */
export interface QuireAiProviderHostOptions extends Pick<QuireAiModelConnectionOptions, "fetch" | "getHeaders" | "streamWorker"> {
  /** Editor's DOM owner. */
  readonly ownerDocument: Document;
  /** Preferences local to this application. */
  readonly storage: Storage;
  /** Initial endpoint when the user has not configured a provider. */
  readonly defaultHostUrl?: string | undefined;
  /** Provider choices supplied by the application. */
  readonly providers?: CreateQuireAiProviderSettingsOptions["providers"] | undefined;
  /** External model authority. The page will not mount a second settings surface. */
  readonly connection?: (() => Promise<QuireAiModelConnection>) | undefined;
  /** Optional application-level reconnect, in place of refreshing mounted panels. */
  readonly reconnect?: (() => void) | undefined;
}
