import type { AuthorityOptions } from "./types";

/**
 * Reason codes the kernel and the room produce. A reason is a code, or a
 * code, a colon and a detail; only the code is registered, the detail is free.
 */
export const KERNEL_REASON_CODES: readonly string[] = [
  "schema", "plugin-refused", "undo-conflict", "non-finite-number", "lone-surrogate", "stale-object", "throws",
  "batch-too-large", "change-too-large"
];

/**
 * The code part of a rejection reason.
 *
 * @param reason - Reason.
 * @returns Text before the first colon, trimmed.
 */
export function reasonCode(reason: string): string {
  const colon = reason.indexOf(":");
  return (colon < 0 ? reason : reason.slice(0, colon)).trim();
}

/**
 * Every reason code a room can answer with: the kernel's, and those its
 * validators and reconcilers declare. Tests treat any other reason as a
 * failure, so a rule cannot reject with an undocumented reason.
 *
 * @param options - Authority rules.
 * @param extra - Codes the host adds.
 * @returns Registered codes.
 */
export function registeredReasons(options: AuthorityOptions, extra: readonly string[] = []): ReadonlySet<string> {
  return new Set([...KERNEL_REASON_CODES, ...extra, ...[...options.validators ?? [], ...options.reconcilers ?? []].flatMap((rule) => rule.reasons ?? [])]);
}
