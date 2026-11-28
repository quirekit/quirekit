import type { OwnerClaim, OwnerLocation } from "./types";

/** @param endpoint - Host-supplied collaboration address. @returns Normalized credential-free socket endpoint. */
export function ownerEndpoint(endpoint: string): string {
  if (typeof endpoint !== "string" || endpoint.length > 2048) throw new Error("Invalid owner endpoint");
  const url = new URL(endpoint);
  if (!["ws:", "wss:"].includes(url.protocol) || url.username || url.password || url.hash || url.search) throw new Error("Invalid owner endpoint");
  return url.href;
}

/** @param leaseMs - Finite timer-safe database lifetime. */
export function validateOwnerLease(leaseMs: number): void {
  if (!Number.isSafeInteger(leaseMs) || leaseMs < 1 || leaseMs > 2_147_483_647) throw new Error("Invalid owner lease");
}

/** @param documentId - Bound namespace. @param claim - Complete host identity. */
export function validateOwnerClaim(documentId: string, claim: OwnerClaim): void {
  if (typeof documentId !== "string" || !documentId.trim() || documentId.length > 200
    || typeof claim.ownerId !== "string" || !/^[a-zA-Z0-9-]{1,100}$/u.test(claim.ownerId)
    || typeof claim.schemaId !== "string" || !claim.schemaId || claim.schemaId.length > 200) throw new Error("Invalid owner claim");
  ownerEndpoint(claim.endpoint); validateOwnerLease(claim.leaseMs);
}

/** @param location - Acquired identity supplied to maintenance. */
export function validateOwnerLocation(location: OwnerLocation): void {
  validateOwnerClaim(location.documentId, { ...location, leaseMs: 1 });
  if (!Number.isSafeInteger(location.term) || location.term < 1 || !Number.isFinite(location.expiresAt)) throw new Error("Invalid owner location");
}
