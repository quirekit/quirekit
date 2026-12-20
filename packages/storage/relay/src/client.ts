/** Options of {@link createRelayFetch}. */
export interface RelayFetchOptions {
  /** Address where the relay is mounted, such as `https://example.com/api/storage`. */
  readonly relay: string;
  /** Name of the target configured on the relay. */
  readonly target: string;
  /**
   * Supplies the caller's proof of identity for the relay itself, read for every request.
   *
   * @returns Token sent as `X-Storage-Relay-Token`.
   */
  readonly token?: () => string | Promise<string>;
  /** Whether cookies reach the relay. Defaults to same-origin requests only. */
  readonly credentials?: RequestCredentials;
  /** Underlying fetch, mainly for tests. */
  readonly fetch?: typeof fetch;
}

/**
 * Creates a fetch that sends storage requests through a relay. Plugins keep using the storage's own
 * address; only its path and query are passed on, because the relay decides which host to contact.
 *
 * @param options - Relay address, target and identity.
 * @returns Fetch for `fetchFor` of `createStorage`.
 */
export function createRelayFetch(options: RelayFetchOptions): typeof fetch {
  const send = options.fetch ?? ((input, init) => fetch(input, init));
  const mount = `${options.relay.replace(/\/+$/u, "")}/${encodeURIComponent(options.target)}`;
  return async (input, init) => {
    const { pathname, search } = new URL(input instanceof Request ? input.url : input);
    const headers = new Headers(init?.headers);
    const token = await options.token?.();
    if (token !== undefined) headers.set("x-storage-relay-token", token);
    return send(`${mount}${pathname}${search}`, { ...init, headers, credentials: options.credentials ?? "same-origin" });
  };
}
