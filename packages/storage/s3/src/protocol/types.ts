import type { StorageErrorCode } from "@quirekit/storage";
import type { StorageXmlParser } from "@quirekit/storage/http";

/** Options of the S3 plugin. */
export interface S3StorageOptions {
  /** XML parser for environments without `DOMParser`. */
  readonly parseXml?: StorageXmlParser;
}

/** One request to a bucket. */
export interface S3Request {
  /** HTTP method. */
  readonly method: "GET" | "HEAD" | "PUT" | "DELETE";
  /** Object key; empty addresses the bucket. */
  readonly key: string;
  /** Storage path the request is about, for error messages. */
  readonly path: string;
  /** Query parameters. */
  readonly query?: Readonly<Record<string, string>>;
  /** Extra headers. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Object content. */
  readonly body?: Blob;
  /** Cancels the request. */
  readonly signal?: AbortSignal | undefined;
}

/** A failed answer with the reason S3 gave. */
export interface S3Failure {
  /** HTTP status. */
  readonly status: number;
  /** S3 error code, when the answer had a body. */
  readonly reason?: string;
  /** Matching storage error code, when the reason is more precise than the status. */
  readonly code?: StorageErrorCode;
}

/** Signed requests and key mapping for one bucket and prefix. */
export interface S3Client {
  /** Parses the service's XML answers. */
  readonly parseXml: StorageXmlParser;
  /**
   * @param path - Storage path.
   * @returns Object key including the connection's prefix.
   */
  keyOf(path: string): string;
  /**
   * @param key - Object key or common prefix.
   * @returns Storage path without trailing `/`.
   */
  pathOf(key: string): string;
  /**
   * @param key - Object key.
   * @returns Value for `x-amz-copy-source`.
   */
  copySource(key: string): string;
  /**
   * @param request - Request to sign and send.
   * @returns Any response.
   */
  send(request: S3Request): Promise<Response>;
  /**
   * Explains a failed answer.
   *
   * @param response - Failed response; its body is consumed.
   * @returns Status and reason.
   */
  failure(response: Response): Promise<S3Failure>;
}
