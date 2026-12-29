/** Options of `createBaiduRelay`. */
export interface BaiduRelayOptions {
  /** Path where the relay is mounted, such as `/api/baidu`. */
  readonly basePath: string;
  /** AppKey of the registered application. */
  readonly appKey: string;
  /** SecretKey of the application. Keep it in the server's environment; it is added only to token requests. */
  readonly secretKey: string;
  /** Callback addresses registered for the application; token requests must name one of them. */
  readonly redirectUris: readonly string[];
  /** Origins of pages that may use the relay, its own included. `*` is refused. */
  readonly origins: readonly string[];
  /**
   * Decides who may use the relay. Users act with their own tokens, but the SecretKey is the application's.
   *
   * @param request - Incoming request with cookies and `X-Storage-Relay-Token`.
   * @returns Whether to continue.
   */
  readonly allow: (request: Request) => boolean | Promise<boolean>;
  /** Largest request body in bytes. Defaults to 100 MiB. */
  readonly maxBodySize?: number;
  /** Longest duration of one request in milliseconds. Defaults to two minutes. */
  readonly timeout?: number;
  /** Fetch used to contact Baidu, mainly for tests. */
  readonly fetch?: typeof fetch;
}
