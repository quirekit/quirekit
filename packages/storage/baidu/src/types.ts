import type { StorageAuthorizationWindow } from "@quirekit/storage";

/** Options of `baiduNetdiskStorage`. */
export interface BaiduNetdiskStorageOptions {
  /** AppKey of the application registered on the Baidu Netdisk open platform. It is public; the SecretKey never belongs here. */
  readonly appKey: string;
  /** Callback address registered for the application, where the host serves `storageAuthorizationCallbackPage()`. */
  readonly redirectUri: string;
  /**
   * Opens the authorization window, mainly for tests. Defaults to a popup.
   *
   * @param url - Authorization page.
   * @returns The window, or null when it was blocked.
   */
  readonly open?: (url: string) => StorageAuthorizationWindow | null;
  /**
   * Current time, mainly for tests.
   *
   * @returns Unix milliseconds.
   */
  readonly now?: () => number;
}

/** Credentials of one authorization, kept as secrets of the connection. */
export interface BaiduTokens {
  /** Token sent with every request. */
  readonly accessToken: string;
  /** Single-use token that renews the access token. */
  readonly refreshToken: string;
  /** Expiry of the access token in Unix milliseconds. */
  readonly expiresAt: number;
  /** Folders the user allowed, as absolute Netdisk paths; `/` grants the whole drive. */
  readonly authorizedPaths: readonly string[];
  /** Permissions the user granted, separated by commas. */
  readonly scope: string;
}

/** Answer of the token endpoints. */
export interface BaiduTokenAnswer {
  /** Zero on success. */
  readonly errno?: number;
  /** New access token. */
  readonly access_token?: string;
  /** New refresh token. */
  readonly refresh_token?: string;
  /** Lifetime in seconds. */
  readonly expires_in?: number;
  /** Granted permissions. */
  readonly scope?: string;
  /** Granted folders. */
  readonly authorized_paths?: readonly string[];
}

/** One file or directory as the list endpoint returns it. */
export interface BaiduItem {
  /** Identifier of the file. */
  readonly fs_id: number;
  /** Absolute Netdisk path. */
  readonly path: string;
  /** Last path segment. */
  readonly server_filename: string;
  /** Size in bytes. */
  readonly size: number;
  /** Modification time in Unix seconds. */
  readonly server_mtime: number;
  /** One for directories. */
  readonly isdir: number;
  /** Content hash kept by the Netdisk, for files only. */
  readonly md5?: string;
}
