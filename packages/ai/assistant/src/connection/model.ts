import { quireAiSuggestedContextTokens } from "./context";
import { connectFetch, connectMarker } from "../provider-settings/providers/connect";
import type { AiChatModelDescriptor, AiChatThinkingLevel } from "@quirekit/ai-chat/session";
import {
  createQuireAiPiDirectRuntime, createQuireAiPiHostRuntime, createQuireAiPiModelPort, loadQuireAiPiHostCatalog, quireAiPiHostReasoningHeader,
  type QuireAiPiDirectRuntimeOptions, type QuireAiPiStreamWorker
} from "@quirekit/ai-orchestrator-pi";
import { createQuireAiPiStreamWorker } from "@quirekit/ai-orchestrator-pi/worker-client";
import type { QuireAiBrowserModelConfig, QuireAiBrowserProviderCatalog } from "../provider-settings/types";
import { quireAiDisconnectedModel } from "../responder/disconnected";
import type { QuireAiModelConnection, QuireAiModelConnectionOptions } from "./types";
import { quireAiModelVision } from "./vision";

/**
 * Resolves the models of a workspace from a browser-direct catalog, an AI Host, or neither.
 * An unreachable Host is not an error: the workspace stays disconnected and says so.
 * @param options - Connection sources.
 * @returns Models and their runtime resolver.
 */
export async function resolveQuireAiModelConnection(options: QuireAiModelConnectionOptions = {}): Promise<QuireAiModelConnection> {
  if (options.browserCatalog !== undefined) return browserConnection(options, options.browserCatalog);
  const hostUrl = options.hostUrl?.trim();
  if (hostUrl === undefined || hostUrl.length === 0) return disconnected("local");
  try {
    return await hostConnection(options, hostUrl);
  } catch {
    return disconnected("fallback");
  }
}

/**
 * @param option - The host's choice of stream Worker.
 * @returns The Worker the connection's runtimes stream through, or undefined to stream on the page. By default it is
 * started on the first model call, so connections that never call a model start none.
 */
function streamWorkerOf(option: QuireAiModelConnectionOptions["streamWorker"]): QuireAiPiStreamWorker | undefined {
  if (option === false) return undefined;
  if (option !== undefined) return option;
  let worker: QuireAiPiStreamWorker | null | undefined;
  return {
    stream(runtime, local, ...call) {
      worker ??= createQuireAiPiStreamWorker() ?? null;
      return worker === null ? local(...call) : worker.stream(runtime, local, ...call);
    },
    close: () => worker?.close()
  };
}

/** @param state - Whether no connection was configured or the Host was unreachable. @returns Credential-free connection. */
function disconnected(state: "fallback" | "local"): QuireAiModelConnection {
  return {
    primaryModel: quireAiDisconnectedModel,
    providerStatus: state === "fallback"
      ? { state, label: { "zh-CN": "模型 Host 不可用 · 尚未连接模型", en: "Model Host unavailable · no model connected" } }
      : { state, label: { "zh-CN": "尚未连接模型 · 请配置浏览器直连或可选 Host", en: "No model connected · configure browser-direct or optional Host" } }
  };
}

/**
 * Connects to standard-protocol providers directly from the browser.
 * @param options - Connection options.
 * @param catalog - Validated browser-direct model catalog.
 * @returns Connected models.
 */
function browserConnection(options: QuireAiModelConnectionOptions, catalog: QuireAiBrowserProviderCatalog): QuireAiModelConnection {
  const models = catalog.profiles.map(createModelDescriptor);
  const streamWorker = streamWorkerOf(options.streamWorker);
  const primaryModel = models.find(model => model.id === catalog.defaultProfileId);
  if (primaryModel === undefined) throw new TypeError("The browser-direct catalog has no default model profile.");
  const runtimes = new Map(catalog.profiles.map(config => [config.id, createQuireAiPiDirectRuntime({
    id: config.id, providerName: config.providerLabel, api: config.protocol, baseUrl: config.baseUrl, modelId: config.model,
    contextWindow: config.contextWindowTokens, maxTokens: config.maxOutputTokens, reasoning: config.thinkingLevel !== "off",
    input: quireAiModelVision(config) ? ["text", "image"] : ["text"],
    auth: createModelAuth(config), timeoutMs: 120_000, maxRetries: 2,
    ...(config.sessionOnly && config.apiKey === connectMarker ? { fetch: connectFetch(config.baseUrl) }
      : options.fetch === undefined ? {} : { fetch: options.fetch }),
    ...(streamWorker === undefined ? {} : { streamWorker })
  })]));
  /** @param id - Selected browser profile. @param thinkingLevel - Optional per-conversation override.
   * @returns Runtime for both conversations and scoped completions. */
  function runtimeFor(id: string, thinkingLevel?: AiChatThinkingLevel) {
    const runtime = runtimes.get(id);
    if (!runtime) throw new TypeError("The selected browser-direct model is unavailable.");
    const configured = catalog.profiles.find(profile => profile.id === id)?.thinkingLevel ?? "off";
    return { ...runtime, thinkingLevel: configured !== "off" && thinkingLevel !== undefined ? thinkingLevel : configured };
  }
  return {
    primaryModel,
    availableModels: models.filter(model => model.id !== primaryModel.id),
    resolveAgentRuntime: ({ model, thinkingLevel }) => runtimeFor(model.id, thinkingLevel),
    resolveModelPort: id => createQuireAiPiModelPort(runtimeFor(id)),
    providerStatus: { state: "connected", label: { "zh-CN": `浏览器直连 · ${models.length} 个模型`, en: `Browser direct · ${models.length} models` } }
  };
}

/**
 * Connects to the model profiles an AI Host publishes.
 * @param options - Connection options.
 * @param hostUrl - Non-empty Host base URL.
 * @returns Connected models; rejects when the catalog cannot be loaded.
 */
async function hostConnection(options: QuireAiModelConnectionOptions, hostUrl: string): Promise<QuireAiModelConnection> {
  const transport = {
    ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
    ...(options.getHeaders === undefined ? {} : { getHeaders: options.getHeaders })
  };
  const catalog = await loadQuireAiPiHostCatalog({ hostUrl, ...transport });
  const models = catalog.profiles.map(profile => Object.freeze({
    id: profile.id, label: profile.label, provider: profile.provider,
    ...(profile.maxOutputTokens === undefined ? {} : { maxOutputTokens: profile.maxOutputTokens }),
    ...(profile.contextWindowTokens === undefined ? {} : { contextWindowTokens: profile.contextWindowTokens }),
    ...suggestedContext(profile.model),
    capabilities: Object.freeze({
      vision: profile.capabilities.vision ?? false,
      ...(profile.capabilities.files === undefined ? {} : { files: profile.capabilities.files }),
      ...(profile.capabilities.reasoning === undefined ? {} : { reasoning: profile.capabilities.reasoning })
    })
  } satisfies AiChatModelDescriptor));
  const primaryModel = models.find(({ id }) => id === catalog.defaultProfileId);
  if (primaryModel === undefined) throw new TypeError("The AI Host catalog has no default profile.");
  const streamWorker = streamWorkerOf(options.streamWorker);
  const connection = {hostUrl, ...transport, ...(streamWorker === undefined ? {} : { streamWorker })};
  const runtimes = new Map(catalog.profiles.map(profile => [profile.id, createQuireAiPiHostRuntime({ ...connection, profile })]));
  /** @param id - Selected server model profile. @returns Runtime authorized by this connection. */
  function runtimeFor(id: string) {
    const runtime = runtimes.get(id);
    if (!runtime) throw new TypeError("The selected AI Host model profile is unavailable.");
    return runtime;
  }
  return {
    primaryModel,
    availableModels: models.filter(({ id }) => id !== primaryModel.id),
    resolveAgentRuntime: ({ model }) => runtimeFor(model.id),
    resolveModelPort(id, effort) {
      const runtime = runtimeFor(id);
      if (effort !== "minimal") return createQuireAiPiModelPort(runtime);
      const profile = catalog.profiles.find(entry => entry.id === id)!;
      if (!profile.capabilities.reasoningOff)
        return createQuireAiPiModelPort(runtime, { thinkingLevel:profile.capabilities.reasoning ? "low" : "off" });
      // The opt-out belongs only to this completion. Preserve authentication and the shared chat runtime.
      return createQuireAiPiModelPort(createQuireAiPiHostRuntime({
        ...connection, profile,
        async getHeaders() {
          const headers = new Headers(await transport.getHeaders?.());
          headers.set(quireAiPiHostReasoningHeader, "off");
          return headers;
        }
      }), { thinkingLevel:"off" });
    },
    providerStatus: { state: "connected", label: { "zh-CN": "已连接模型 Host", en: "Model Host connected" } }
  };
}

/** @param model - Provider model id. @returns Descriptor field for a model with a suggested usable context. */
function suggestedContext(model: string): Pick<AiChatModelDescriptor, "suggestedContextTokens"> {
  const suggestedContextTokens = quireAiSuggestedContextTokens(model);
  return suggestedContextTokens === undefined ? {} : { suggestedContextTokens };
}

/** @param config - Browser-direct model profile. @returns Provider-neutral model descriptor. */
function createModelDescriptor(config: QuireAiBrowserModelConfig): AiChatModelDescriptor {
  return Object.freeze({
    id: config.id, label: config.model, provider: config.providerLabel,
    maxOutputTokens: config.maxOutputTokens, contextWindowTokens: config.contextWindowTokens, thinkingLevel: config.thinkingLevel,
    ...suggestedContext(config.model),
    capabilities: Object.freeze({ vision: quireAiModelVision(config), files: true, reasoning: config.thinkingLevel !== "off" })
  });
}

/** @param config - Browser-direct model profile. @returns Pi authentication for the profile's header scheme. */
function createModelAuth(config: QuireAiBrowserModelConfig): QuireAiPiDirectRuntimeOptions["auth"] {
  return config.authScheme === "api-key"
    ? { apiKey: config.apiKey, headers: { "api-key": config.apiKey, authorization: null } }
    : { apiKey: config.apiKey };
}
