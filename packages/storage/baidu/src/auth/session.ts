import { v4 } from "uuid";
import { StorageError, openStorageAuthorization } from "@quirekit/storage";
import type { StorageConnectRequest } from "@quirekit/storage";
import type { BaiduNetdiskStorageOptions, BaiduTokens } from "../types.js";
import { readTokens, requestTokens, storeTokens } from "./tokens.js";

/** Renewal starts this long before the access token expires. */
const renewAhead = 24 * 3600 * 1000;

/** Owner of the tokens of one connection. */
export interface BaiduSession {
  /** @returns Current tokens. */
  tokens(): BaiduTokens;
  /** @returns An access token, renewed first when it is about to expire. */
  token(): Promise<string>;
  /** @returns A renewed access token, after the Netdisk refused the current one. */
  renew(): Promise<string>;
  /** @returns Tokens of a new authorization. Only call it while a user gesture is still active. */
  authorize(): Promise<BaiduTokens>;
}

/**
 * Opens the authorization page and exchanges its code for tokens.
 *
 * @param request - Connect request.
 * @param options - Application settings.
 * @returns New tokens, already stored.
 */
async function authorize(request: StorageConnectRequest, options: BaiduNetdiskStorageOptions): Promise<BaiduTokens> {
  const state = v4();
  const query = new URLSearchParams({ client_id: options.appKey, redirect_uri: options.redirectUri, state, show_dir: "1" });
  const answer = await openStorageAuthorization({
    url: `https://pan.baidu.com/union/oauth/authorize?${query}`, redirectUri: options.redirectUri, state,
    ...(options.open === undefined ? {} : { open: options.open }),
    ...(request.signal === undefined ? {} : { signal: request.signal })
  });
  const code = answer.get("code");
  if (code === null) throw new StorageError("unauthenticated", "The authorization page returned no code.");
  const tokens = await requestTokens(request, "code2token", { code, redirect_uri: options.redirectUri, state }, (options.now ?? Date.now)());
  await storeTokens(request, tokens);
  return tokens;
}

/**
 * Starts the token session of a connection. Without stored tokens it opens the authorization page, which only
 * works when a click started the connection; it does so before any other network request.
 *
 * @param request - Connect request.
 * @param options - Application settings.
 * @returns The session.
 */
export async function openBaiduSession(request: StorageConnectRequest, options: BaiduNetdiskStorageOptions): Promise<BaiduSession> {
  const now = options.now ?? Date.now;
  let current = await readTokens(request);
  if (current === undefined) {
    if (!request.interactive) throw new StorageError("unauthenticated", "Baidu Netdisk has not been authorized yet.");
    current = await authorize(request, options);
  }
  let renewing: Promise<string> | undefined;
  const session: BaiduSession = {
    tokens: () => current!,
    token: async () => {
      if (now() < current!.expiresAt - renewAhead) return current!.accessToken;
      // An early renewal that fails still leaves the old token until it expires.
      return session.renew().catch((error: unknown) => {
        if (now() < current!.expiresAt) return current!.accessToken;
        throw error;
      });
    },
    // A refresh token works once, so concurrent refusals share one renewal.
    renew: () => renewing ??= (async () => {
      try {
        current = await requestTokens(request, "refreshtoken", { refresh_token: current!.refreshToken }, now(), current!.authorizedPaths);
      } catch (error) {
        await storeTokens(request, { ...current!, accessToken: "", refreshToken: "" });
        throw error;
      }
      await storeTokens(request, current);
      return current.accessToken;
    })().finally(() => { renewing = undefined; }),
    authorize: async () => current = await authorize(request, options)
  };
  return session;
}
