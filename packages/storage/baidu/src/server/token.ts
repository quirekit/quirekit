import { BaiduRelayRejection } from "./rules.js";
import type { BaiduRelayOptions } from "./types.js";

/** Largest token request; it only carries a code or a refresh token. */
const maxTokenBody = 16 * 1024;

/**
 * Rebuilds a token request with the application's credentials. Only the documented fields pass.
 *
 * @param request - Request from the page.
 * @param endpoint - `code2token` or `refreshtoken`.
 * @param options - Application credentials and callback addresses.
 * @returns The JSON body for Baidu.
 */
export async function tokenBody(request: Request, endpoint: string, options: BaiduRelayOptions): Promise<string> {
  const text = await request.text();
  if (text.length > maxTokenBody) throw new BaiduRelayRejection(413, "The token request is too large.");
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new BaiduRelayRejection(400, "The token request is not JSON.");
  }
  const credentials = { client_id: options.appKey, client_secret: options.secretKey };
  if (endpoint === "refreshtoken") {
    if (typeof body["refresh_token"] !== "string") throw new BaiduRelayRejection(400, "The refresh token is missing.");
    return JSON.stringify({ ...credentials, refresh_token: body["refresh_token"] });
  }
  const { code, redirect_uri: redirectUri, state } = body;
  if (typeof code !== "string" || typeof redirectUri !== "string") throw new BaiduRelayRejection(400, "The code or callback address is missing.");
  if (!options.redirectUris.includes(redirectUri)) throw new BaiduRelayRejection(403, "The callback address is not registered.");
  return JSON.stringify({ ...credentials, code, redirect_uri: redirectUri, ...(typeof state === "string" ? { state } : {}) });
}
