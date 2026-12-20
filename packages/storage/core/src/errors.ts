import type { StorageEntry } from "./contract/index.js";

/** Reasons an operation can fail, shared by every storage. */
export type StorageErrorCode =
  /** The file changed or was deleted since the version the caller knows. */
  | "conflict"
  /** Something already exists at the target. */
  | "already-exists"
  | "not-found"
  /** A directory still has content. */
  | "not-empty"
  /** Another program holds the file. */
  | "locked"
  /** Sign-in, permission prompt or new credentials are needed. */
  | "unauthenticated"
  /** Signed in, but not allowed. */
  | "forbidden"
  | "rate-limited"
  | "quota-exceeded"
  | "too-large"
  /** Offline, wrong address or blocked by the browser's cross-origin rules; a page cannot tell these apart. */
  | "unreachable"
  | "unsupported"
  | "invalid-path"
  | "invalid-config"
  | "aborted"
  | "unexpected";

/** Details of a {@link StorageError}. */
export interface StorageErrorDetails {
  /** Path the operation was about. */
  readonly path?: string;
  /** Whether repeating the same call may succeed. */
  readonly retryable?: boolean;
  /** Wait requested by the storage, in milliseconds. */
  readonly retryAfter?: number;
  /** Whether a change may have been applied although it failed. */
  readonly outcomeUnknown?: boolean;
  /** Current remote entry of a conflict; null when the file is gone. */
  readonly current?: StorageEntry | null;
  /** Original error. Must not contain secrets. */
  readonly cause?: unknown;
}

const retryableCodes: ReadonlySet<StorageErrorCode> = new Set(["rate-limited", "unreachable", "locked"]);

/** The only error type storage connections throw. The message is for developers; interfaces use the code. */
export class StorageError extends Error {
  /** Reason of the failure. */
  readonly code: StorageErrorCode;
  /** Path the operation was about. */
  readonly path?: string;
  /** Whether repeating the same call may succeed. */
  readonly retryable: boolean;
  /** Wait requested by the storage, in milliseconds. */
  readonly retryAfter?: number;
  /** Whether the change may have been applied; read the file back instead of retrying. */
  readonly outcomeUnknown: boolean;
  /** Current remote entry of a conflict; null when the file is gone. */
  readonly current?: StorageEntry | null;

  /**
   * @param code - Reason of the failure.
   * @param message - Developer-facing explanation without secrets.
   * @param details - Optional context.
   */
  constructor(code: StorageErrorCode, message: string, details: StorageErrorDetails = {}) {
    super(message, details.cause === undefined ? undefined : { cause: details.cause });
    this.name = "StorageError";
    this.code = code;
    this.retryable = details.retryable ?? retryableCodes.has(code);
    this.outcomeUnknown = details.outcomeUnknown ?? false;
    if (details.path !== undefined) this.path = details.path;
    if (details.retryAfter !== undefined) this.retryAfter = details.retryAfter;
    if (details.current !== undefined) this.current = details.current;
  }
}

/**
 * Recognizes a storage error, including one from another copy of this package.
 *
 * @param error - Any thrown value.
 * @param code - Optional code it must have.
 * @returns Whether it is a storage error with that code.
 */
export function isStorageError(error: unknown, code?: StorageErrorCode): error is StorageError {
  if (!(error instanceof Error) || error.name !== "StorageError" || !("code" in error)) return false;
  return code === undefined || error.code === code;
}

/**
 * Wraps an unknown failure, keeping storage errors and cancellation recognizable.
 *
 * @param error - Thrown value.
 * @param path - Path the operation was about.
 * @returns A storage error.
 */
export function toStorageError(error: unknown, path?: string): StorageError {
  if (isStorageError(error)) return error;
  const details = { cause: error, ...(path === undefined ? {} : { path }) };
  if (error instanceof Error && error.name === "AbortError") return new StorageError("aborted", "The operation was cancelled.", details);
  return new StorageError("unexpected", "The storage failed unexpectedly.", details);
}
