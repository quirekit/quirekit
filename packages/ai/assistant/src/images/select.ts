import type { QuireAiResolvedProviderConnection } from "../provider-settings/types";
import { createQuireAiDashScopeImages } from "./dashscope";
import type { QuireAiImageGenerator } from "./types";

/** Hosts of Alibaba Cloud Model Studio and the Qwen API, whose keys also reach Qwen-Image on the same host. */
const dashScopeHost = /(^|\.)(dashscope(-intl)?\.aliyuncs\.com|maas\.aliyuncs\.com|qianwenaiapi\.com)$/u;

/**
 * Finds a picture generator among the models the page is connected to: a Model Studio or Qwen API profile with a key
 * reaches Qwen-Image on the same host with the same key.
 * @param connection - The page's provider connection.
 * @param fetch - Fetch implementation for tests or an application gateway.
 * @returns The generator, or undefined when no connected provider generates pictures.
 */
export function quireAiImageGenerator(connection: QuireAiResolvedProviderConnection, fetch?: typeof globalThis.fetch): QuireAiImageGenerator | undefined {
  if (connection.mode !== "browser") return undefined;
  for (const profile of connection.catalog.profiles) {
    if (!profile.apiKey) continue;
    let url: URL;
    try { url = new URL(profile.baseUrl); } catch { continue; }
    if (dashScopeHost.test(url.hostname)) return createQuireAiDashScopeImages({ apiKey: profile.apiKey, origin: url.origin, fetch });
  }
  return undefined;
}
