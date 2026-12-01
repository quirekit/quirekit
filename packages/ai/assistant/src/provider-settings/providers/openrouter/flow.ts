/** OpenRouter's sign-in page and key exchange, as its PKCE guide documents them. */
export const openRouterAuthUrl = "https://openrouter.ai/auth";
export const openRouterKeyExchangeUrl = "https://openrouter.ai/api/v1/auth/keys";

/** A sign-in that failed, with a sentence people can act on. */
export class QuireAiSignInError extends Error {}

/**
 * @param callbackUrl - Page OpenRouter returns to.
 * @param challenge - PKCE code challenge.
 * @param state - Value echoed back on the callback.
 * @returns The sign-in page address.
 */
export function openRouterSignInUrl(callbackUrl: string, challenge: string, state: string): string {
  const query = new URLSearchParams({ callback_url: callbackUrl, code_challenge: challenge, code_challenge_method: "S256", state, key_label: "QuireKit" });
  return `${openRouterAuthUrl}?${query.toString()}`;
}

/**
 * Reads the authorization code from the page OpenRouter returned to.
 * @param href - Address of the returned page.
 * @param state - State sent with the request; a different one is refused.
 * @returns The code.
 */
export function readOpenRouterCallback(href: string, state: string): string {
  const query = new URL(href).searchParams;
  if (query.get("state") !== null && query.get("state") !== state) throw new QuireAiSignInError("登录返回的校验值不一致，请重新登录。");
  const code = query.get("code");
  if (!code) throw new QuireAiSignInError(query.get("error") ? "OpenRouter 没有授权，登录已取消。" : "OpenRouter 没有返回授权码，请重新登录。");
  return code;
}

/**
 * Exchanges the authorization code for a key on the person's own OpenRouter account.
 * @param code - Authorization code.
 * @param verifier - PKCE verifier the challenge was made from.
 * @param fetchImpl - Fetch implementation.
 * @returns The issued key.
 */
export async function exchangeOpenRouterCode(code: string, verifier: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  let response: Response;
  try {
    response = await fetchImpl(openRouterKeyExchangeUrl, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: "S256" })
    });
  } catch {
    throw new QuireAiSignInError("无法连接 OpenRouter，请检查网络后重试。");
  }
  if (response.status === 403) throw new QuireAiSignInError("授权码无效或已过期，请重新登录。");
  if (!response.ok) throw new QuireAiSignInError(`OpenRouter 返回错误（${response.status}），请稍后重试。`);
  const body = await response.json().catch(() => undefined) as { key?: unknown } | undefined;
  if (typeof body?.key !== "string" || body.key === "") throw new QuireAiSignInError("OpenRouter 没有返回 API Key，请重新登录。");
  return body.key;
}
