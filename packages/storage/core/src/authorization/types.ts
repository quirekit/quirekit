/** A window opened for an authorization, as far as the opener needs it. */
export interface StorageAuthorizationWindow {
  /** Whether the user closed it. */
  readonly closed: boolean;
  /** Closes the window. */
  close(): void;
}

/** Options of `openStorageAuthorization`. */
export interface StorageAuthorizationOptions {
  /** Authorization page of the storage, with the redirect address and `state` already in its query. */
  readonly url: string;
  /** Callback address registered with the storage; only answers at this address are accepted. */
  readonly redirectUri: string;
  /** Random value sent in the authorization request; the answer must carry it back. */
  readonly state: string;
  /** Longest wait in milliseconds. Defaults to ten minutes. */
  readonly timeout?: number;
  /** Stops waiting and closes the window. */
  readonly signal?: AbortSignal;
  /**
   * Opens the window. Defaults to a popup of the current page.
   *
   * @param url - Authorization page.
   * @returns The window, or null when the browser blocked it.
   */
  readonly open?: (url: string) => StorageAuthorizationWindow | null;
}
