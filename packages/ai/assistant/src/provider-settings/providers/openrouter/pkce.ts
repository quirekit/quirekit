/** @param bytes - Raw bytes. @returns Their base64url text without padding. */
function base64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** @param length - Byte count. @returns Random base64url text. */
export function randomUrlToken(length: number): string {
  return base64url(crypto.getRandomValues(new Uint8Array(length)));
}

/**
 * @param verifier - PKCE code verifier.
 * @returns Its S256 code challenge: base64url of the SHA-256 digest.
 */
export async function pkceChallenge(verifier: string): Promise<string> {
  return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
}
