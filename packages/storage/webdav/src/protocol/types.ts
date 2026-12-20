import type { StorageXmlParser } from "@quirekit/storage/http";

/** Options of the WebDAV plugin. */
export interface WebdavStorageOptions {
  /** XML parser for environments without `DOMParser`. */
  readonly parseXml?: StorageXmlParser;
}

/** One request to a WebDAV server. */
export interface WebdavRequest {
  /** HTTP method. */
  readonly method: string;
  /** Storage path the request addresses. */
  readonly path: string;
  /** Whether the address must end with `/`. */
  readonly directory?: boolean;
  /** Extra headers. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Request content. */
  readonly body?: Blob | string;
  /** Cancels the request. */
  readonly signal?: AbortSignal | undefined;
}

/** Address mapping and authenticated requests of one server directory. */
export interface WebdavClient {
  /** Parses the server's XML answers. */
  readonly parseXml: StorageXmlParser;
  /**
   * @param path - Storage path.
   * @param directory - Whether to end with `/`.
   * @returns Absolute address.
   */
  address(path: string, directory?: boolean): string;
  /**
   * @param href - Address from a server answer, absolute or host-relative.
   * @returns Storage path, or undefined when it lies outside the connection.
   */
  pathOf(href: string): string | undefined;
  /**
   * @param request - Request to send.
   * @returns Any response, except that rejected sign-ins throw.
   */
  send(request: WebdavRequest): Promise<Response>;
}
