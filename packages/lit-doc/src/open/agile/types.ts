/** Validated parameters of a password-encrypted AES-256-CBC / SHA-512 package. */
export interface AgileEncryption {
  /** Package salt used for integrity and segment IVs. */
  packageSalt: Uint8Array
  /** Password derivation salt, also the IV of each password-encrypted field. */
  passwordSalt: Uint8Array
  /** Bounded number of password-hash iterations. */
  spinCount: number
  /** Encrypted random password verifier. */
  verifier: Uint8Array
  /** Encrypted SHA-512 of the verifier. */
  verifierHash: Uint8Array
  /** Password-wrapped package key. */
  packageKey: Uint8Array
  /** Encrypted key for the package HMAC. */
  hmacKey: Uint8Array
  /** Encrypted expected HMAC of the entire package stream. */
  hmacValue: Uint8Array
}
