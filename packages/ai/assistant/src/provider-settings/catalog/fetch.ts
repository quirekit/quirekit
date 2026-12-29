import { connectFetch, connectMarker } from "../providers/connect";
import type { QuireAiBrowserModelDraft } from "../types";
import type { QuireAiProviderModelInfo } from "./types";

/** A model list request that failed, with a sentence people can act on. */
export class QuireAiProviderModelsError extends Error {
  /**
   * @param message - Default explanation.
   * @param english - Equivalent explanation for English settings.
   */
  constructor(message: string, private readonly english = message) {
    super(message);
  }

  /** @param locale - Interface language. @returns The failure and recovery suggestion for this language. */
  localized(locale: string): string {
    return locale.startsWith("en") ? this.english : this.message;
  }
}

/** @param profile - Model configuration of the provider. @returns The model list address and its headers. */
function modelsRequest(profile: QuireAiBrowserModelDraft): { url: string; headers: Record<string, string> } {
  const base = profile.baseUrl.trim().replace(/\/+$/, "");
  const key = profile.apiKey.trim();
  const auth: Record<string, string> = key === "" ? {} : profile.authScheme === "bearer" ? { authorization: `Bearer ${key}` }
    : profile.authScheme === "x-api-key" ? { "x-api-key": key } : { "api-key": key };
  if (profile.protocol === "anthropic-messages") {
    // Anthropic serves browsers only when the request says so; its address in settings has no version segment.
    return { url: `${base}${/\/v1$/.test(base) ? "" : "/v1"}/models?limit=1000`,
      headers: { ...auth, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" } };
  }
  return { url: `${base}/models`, headers: auth };
}

/** @param value - A number field of a list entry. @returns It as a positive integer, or undefined. */
const tokens = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.round(value) : undefined;

/**
 * Reads the models a provider offers, from the OpenAI-compatible `/models` list or Anthropic's `/v1/models`.
 * @param profile - Model configuration of the provider, with its address and key.
 * @param fetchImpl - Fetch implementation.
 * @param signal - Cancels the request.
 * @returns Offered models sorted by id; rejects with a {@link QuireAiProviderModelsError}.
 */
export async function fetchQuireAiProviderModels(profile: QuireAiBrowserModelDraft, fetchImpl: typeof fetch = fetch,
  signal?: AbortSignal): Promise<QuireAiProviderModelInfo[]> {
  const { url, headers } = modelsRequest(profile);
  let response: Response;
  try {
    if (profile.sessionOnly && profile.apiKey === connectMarker) fetchImpl = connectFetch(profile.baseUrl);
    response = await fetchImpl(url, { headers, ...(signal ? { signal } : {}) });
  } catch {
    if (profile.sessionOnly) throw new QuireAiProviderModelsError("请检查扩展中授权的两个页面和服务地址。", "Check the paired tabs and server address in QuireKit Connect.");
    throw new QuireAiProviderModelsError(
      "无法连接服务商，请检查地址与网络，或该服务商不允许浏览器直接访问。",
      "Couldn’t connect. Check the address and network, and make sure this provider allows browser access."
    );
  }
  if (profile.sessionOnly && (response.status === 401 || response.status === 403)) throw new QuireAiProviderModelsError(
    "请在 Open WebUI 页面检查登录状态和模型权限，再重新配对。", "Check your Open WebUI login and model permissions, then pair again."
  );
  if (response.status === 401 || response.status === 403) throw new QuireAiProviderModelsError(
    `API Key 无效或没有权限（${response.status}）。`, `Invalid API key or insufficient permissions (${response.status}).`
  );
  if (response.status === 404) throw new QuireAiProviderModelsError(
    "该地址没有模型列表接口（404），请检查 API Base URL。", "Model list unavailable (404). Check the API URL."
  );
  if (!response.ok) throw new QuireAiProviderModelsError(
    `服务商返回错误（${response.status}）。`, `The provider returned an error (${response.status}).`
  );
  const body = await response.json().catch(() => undefined) as { data?: unknown; models?: unknown } | undefined;
  const entries = Array.isArray(body?.data) ? body.data : Array.isArray(body?.models) ? body.models : undefined;
  if (entries === undefined) throw new QuireAiProviderModelsError(
    "返回内容不是模型列表。", "The provider did not return a model list."
  );
  const models = new Map<string, QuireAiProviderModelInfo>();
  for (const entry of entries as Record<string, unknown>[]) {
    const id = typeof entry?.id === "string" ? entry.id : typeof entry?.name === "string" ? entry.name : undefined;
    if (!id) continue;
    const label = typeof entry.display_name === "string" ? entry.display_name : typeof entry.name === "string" && entry.name !== id ? entry.name : undefined;
    const contextWindowTokens = tokens(entry.context_length) ?? tokens(entry.context_window) ?? tokens(entry.max_input_tokens);
    const vision = reportedVision(entry);
    models.set(id, { id, ...(label ? { label } : {}), ...(contextWindowTokens ? { contextWindowTokens } : {}), ...(vision === undefined ? {} : { vision }) });
  }
  return [...models.values()].sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * @param entry - One model of a provider's list.
 * @returns Whether it reads images, from OpenRouter's input modalities or a capability flag; undefined when unreported.
 */
function reportedVision(entry: Record<string, unknown>): boolean | undefined {
  const architecture = entry.architecture as { input_modalities?: unknown } | undefined;
  const modalities = architecture?.input_modalities ?? entry.input_modalities ?? (entry.modalities as { input?: unknown } | undefined)?.input;
  if (Array.isArray(modalities)) return modalities.includes("image");
  const capabilities = entry.capabilities as { vision?: unknown } | undefined;
  return typeof capabilities?.vision === "boolean" ? capabilities.vision : undefined;
}
