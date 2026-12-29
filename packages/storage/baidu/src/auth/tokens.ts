import { StorageError } from "@quirekit/storage";
import type { StorageConnectRequest } from "@quirekit/storage";
import type { BaiduTokenAnswer, BaiduTokens } from "../types.js";

/** Secrets the plugin keeps for one authorization. */
export const baiduSecrets = ["accessToken", "refreshToken", "expiresAt", "authorizedPaths", "scope"] as const;

/** Lifetime assumed when the answer leaves it out: the documented thirty days. */
const defaultLifetime = 30 * 24 * 3600;

/**
 * Reads the stored authorization.
 *
 * @param request - Connect request with the secret store.
 * @returns The tokens, or undefined when the drive was never authorized or the authorization was dropped.
 */
export async function readTokens(request: StorageConnectRequest): Promise<BaiduTokens | undefined> {
  const [accessToken, refreshToken, expiresAt, authorizedPaths, scope] = await Promise.all(baiduSecrets.map(name => request.secret(name)));
  if (!accessToken || !refreshToken) return undefined;
  return {
    accessToken, refreshToken, expiresAt: Number(expiresAt) || 0,
    authorizedPaths: authorizedPaths ? JSON.parse(authorizedPaths) as string[] : ["/"], scope: scope ?? ""
  };
}

/**
 * Keeps an authorization; empty tokens drop it, so that the next connection from a click asks again.
 *
 * @param request - Connect request with the secret store.
 * @param tokens - Tokens to keep.
 */
export async function storeTokens(request: StorageConnectRequest, tokens: BaiduTokens): Promise<void> {
  await request.storeSecret("accessToken", tokens.accessToken);
  await request.storeSecret("refreshToken", tokens.refreshToken);
  await request.storeSecret("expiresAt", String(tokens.expiresAt));
  await request.storeSecret("authorizedPaths", JSON.stringify(tokens.authorizedPaths));
  await request.storeSecret("scope", tokens.scope);
}

/**
 * Calls a token endpoint. The relay adds the application's AppKey and SecretKey.
 *
 * @param request - Connect request with network access.
 * @param endpoint - `code2token` or `refreshtoken`.
 * @param body - Code or refresh token, without application credentials.
 * @param now - Current time in Unix milliseconds.
 * @param previous - Folders of the authorization being renewed, used when the answer leaves them out.
 * @returns New tokens.
 */
export async function requestTokens(
  request: StorageConnectRequest, endpoint: "code2token" | "refreshtoken", body: Readonly<Record<string, string>>,
  now: number, previous?: readonly string[]
): Promise<BaiduTokens> {
  let answer: BaiduTokenAnswer;
  try {
    const response = await request.fetch(`https://pan.baidu.com/xpan/oauth/${endpoint}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), credentials: "omit", cache: "no-store",
      ...(request.signal === undefined ? {} : { signal: request.signal })
    });
    answer = await response.json() as BaiduTokenAnswer;
  } catch (cause) {
    if (request.signal?.aborted) throw new StorageError("aborted", "Authorization was cancelled.", { cause });
    throw new StorageError("unreachable", "The token service did not answer.", { cause });
  }
  if ((answer.errno ?? 0) !== 0 || !answer.access_token || !answer.refresh_token) {
    throw new StorageError("unauthenticated", `Baidu Netdisk refused the authorization (${answer.errno ?? "no token"}).`);
  }
  return {
    accessToken: answer.access_token, refreshToken: answer.refresh_token,
    expiresAt: now + (answer.expires_in ?? defaultLifetime) * 1000,
    authorizedPaths: answer.authorized_paths ?? previous ?? ["/"], scope: answer.scope ?? ""
  };
}
