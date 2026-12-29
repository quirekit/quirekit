import type { StorageEntry } from "@quirekit/storage";
import type { BaiduClient } from "../api/client.js";
import type { BaiduScope } from "../scope.js";

/** What every operation needs. */
export interface BaiduContext {
  /** Calls with the access token. */
  readonly client: BaiduClient;
  /** @returns The part of the drive the current authorization reaches. */
  scope(): BaiduScope;
}

/** An entry together with the Netdisk's identifier of it. */
export interface BaiduLocated {
  /** Entry in storage terms. */
  readonly entry: StorageEntry;
  /** Identifier of files and real directories; absent for the root and directories above allowed folders. */
  readonly fsId?: number;
}

/** Base of the file endpoints. */
export const fileEndpoint = "https://pan.baidu.com/rest/2.0/xpan/file";

/**
 * @param method - Value of the `method` parameter.
 * @param query - Further parameters.
 * @returns Address of a file endpoint call.
 */
export function fileCall(method: string, query: Readonly<Record<string, string>> = {}): string {
  return `${fileEndpoint}?${new URLSearchParams({ method, ...query })}`;
}
