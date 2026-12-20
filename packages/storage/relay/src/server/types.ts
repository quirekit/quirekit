/** One storage the relay may contact. */
export interface StorageRelayTarget {
  /** Address of a WebDAV folder or S3 bucket. Nothing outside it can be reached. */
  readonly baseUrl: string;
  /**
   * Adds credentials held by the server. Credentials sent by the client are dropped first. Everyone
   * accepted by `allow` then acts with these rights. Absent means clients send their own credentials.
   *
   * @param request - Checked request to the storage.
   * @returns The request to send.
   */
  readonly authorize?: (request: Request) => Promise<Request>;
}

/** Options of `createStorageRelay`. */
export interface StorageRelayOptions {
  /** Path where the relay is mounted, such as `/api/storage`. */
  readonly basePath: string;
  /** Storages by name. Requests can only name one; they never carry an address. */
  readonly targets: Readonly<Record<string, StorageRelayTarget>>;
  /**
   * Decides who may use a target. Cross-origin rules only restrain browsers and do not replace this.
   *
   * @param request - Incoming request with cookies and `X-Storage-Relay-Token`.
   * @param target - Requested target name.
   * @returns Whether to continue.
   */
  readonly allow: (request: Request, target: string) => boolean | Promise<boolean>;
  /** Origins of pages that may use the relay, its own included. `*` is refused. */
  readonly origins: readonly string[];
  /** Largest request body in bytes. Defaults to 100 MiB. */
  readonly maxBodySize?: number;
  /** Longest duration of one request in milliseconds. Defaults to two minutes. */
  readonly timeout?: number;
  /** Fetch used to contact storages, mainly for tests. */
  readonly fetch?: typeof fetch;
}
