import { StorageError } from "@quirekit/storage";
import type { StorageErrorCode } from "@quirekit/storage";

/** Numbers by which the Netdisk reports that the access token is no longer accepted. */
export const tokenRefusals: ReadonlySet<number> = new Set([-6, 111, 20040, 31045]);

const codes: Readonly<Record<number, StorageErrorCode>> = {
  [-6]: "unauthenticated", 111: "unauthenticated", 20040: "unauthenticated", 31045: "unauthenticated",
  [-7]: "invalid-path", [-8]: "already-exists", [-9]: "not-found", 31066: "not-found",
  [-10]: "quota-exceeded", 20011: "forbidden", 31024: "forbidden", 6: "forbidden",
  31034: "rate-limited", 9013: "rate-limited", 9019: "rate-limited", 31364: "too-large"
};

/** What a failed call was about. */
export interface BaiduErrorContext {
  /** Storage path. */
  readonly path: string;
  /** Whether the call changes files, so that a failure may still have applied. */
  readonly changes: boolean;
}

/**
 * Translates an error number of the Netdisk into the shared error type.
 *
 * @param errno - Number from the answer.
 * @param context - Path and whether the call changes files.
 * @returns The error to throw.
 */
export function baiduError(errno: number, context: BaiduErrorContext): StorageError {
  const code = codes[errno] ?? "unexpected";
  return new StorageError(code, `Baidu Netdisk answered with error ${errno}.`, {
    path: context.path,
    ...(code === "rate-limited" ? { retryable: true } : {}),
    ...(code === "unexpected" && context.changes ? { outcomeUnknown: true } : {})
  });
}
