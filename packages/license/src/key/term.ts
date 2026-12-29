import type { QuireKitLicenseCheck, QuireKitLicenseTerm, QuireKitOemTerm } from "../types";

const isoDate = /^\d{4}-\d{2}-\d{2}$/u;
const maxTimestamp = 8_640_000_000_000_000;

/**
 * Checks the date format used for release cutoffs.
 * @param value - Candidate date.
 * @returns Whether the value has `YYYY-MM-DD` format.
 */
export function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && isoDate.test(value);
}

/**
 * Reads the one supported term from an issuance input or a signed payload.
 * @param value - Object containing the term fields.
 * @returns The term, or undefined for missing, conflicting or malformed fields.
 */
export function readLicenseTerm(value: object): QuireKitLicenseTerm | undefined {
  const { updatesUntil, expiresAt, permanent } = value as Readonly<Record<string, unknown>>;
  if (updatesUntil !== undefined) {
    return isIsoDate(updatesUntil) && expiresAt === undefined && permanent === undefined ? { updatesUntil } : undefined;
  }
  if (expiresAt !== undefined) {
    return typeof expiresAt === "number" && Number.isSafeInteger(expiresAt) && expiresAt > 0 && expiresAt <= maxTimestamp && permanent === undefined
      ? { expiresAt } : undefined;
  }
  return permanent === true ? { permanent } : undefined;
}

/**
 * Applies the same OEM term restrictions to issuance, logged records and certificate verification.
 * @param value - Input fields or a decoded certificate.
 * @returns The signed term and offline permission, or undefined for an unsupported combination.
 */
export function readOemTerm(value: object): QuireKitOemTerm | undefined {
  const { offline } = value as { readonly offline?: unknown };
  if (offline !== undefined && typeof offline !== "boolean") return undefined;
  const term = readLicenseTerm(value);
  if (term?.updatesUntil !== undefined) return { updatesUntil: term.updatesUntil, ...(offline ? { offline } : {}) };
  return term?.permanent && offline === true ? { permanent: true, offline: true } : undefined;
}

/**
 * Applies the current clock to a result whose signed scope has already been verified.
 * @param result - Check before the runtime deadline is applied.
 * @returns The current check result.
 */
export function checkLicenseExpiry(result: QuireKitLicenseCheck): QuireKitLicenseCheck {
  if (result.status === "licensed" && result.expiresAt !== undefined && Date.now() >= result.expiresAt) {
    return { status: "invalid", reason: "expired", expiresAt: result.expiresAt };
  }
  return result;
}
