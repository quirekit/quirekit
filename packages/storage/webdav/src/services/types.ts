import type { StorageField, StorageText } from "@quirekit/storage";
import type { WebdavStorageOptions } from "../protocol/index.js";

/** A service reached over WebDAV whose address users should not have to know. */
export interface WebdavService {
  /** Stable plugin identifier written into connection records. */
  readonly id: string;
  /** Name in the list of storages. */
  readonly name: StorageText;
  /** What the user should know before choosing it. */
  readonly description?: StorageText;
  /** Settings without secrets. The field `username` holds the account name. */
  readonly fields: readonly StorageField[];
  /** The app password, stored as the secret `password`. Surrounding blanks from pasting are ignored. */
  readonly password: Omit<StorageField, "name" | "type" | "required">;
  /**
   * @param values - Entered settings.
   * @returns WebDAV address.
   */
  address(values: Readonly<Record<string, unknown>>): string;
}

/** Options of services that people host themselves. */
export interface HostedWebdavOptions extends WebdavStorageOptions {
  /** Address of the only server to offer. Users then enter just their account. */
  readonly server?: string;
}
