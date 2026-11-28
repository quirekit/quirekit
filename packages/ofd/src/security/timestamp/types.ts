/** Options for building an RFC 3161 timestamp request. */
export interface OFDTimestampRequestOptions {
  /** Digest algorithm OID the imprint uses; defaults to SHA-256, which public authorities accept widely. */
  readonly digestAlgorithm?: string;
  /** Policy the authority should apply; omitted lets the authority choose. */
  readonly policy?: string;
  /** Whether the authority should embed its certificate in the token; defaults to true so verification needs no lookup. */
  readonly includeCertificate?: boolean;
}

/** Options for a client that obtains timestamp tokens from an RFC 3161 authority over HTTP. */
export interface OFDTimestampClientOptions extends OFDTimestampRequestOptions {
  /** Address that accepts `application/timestamp-query` posts; a browser needs one the authority or a host proxy serves with CORS. */
  readonly url: string;
  /** Extra request headers, such as credentials a paid authority requires. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Fetch implementation; defaults to the global one. */
  readonly fetch?: typeof fetch;
}

/** Obtains a timestamp token over a signature value. */
export type OFDTimestampClient = (
  signature: Uint8Array,
  signal?: AbortSignal
) => Promise<Uint8Array>;
