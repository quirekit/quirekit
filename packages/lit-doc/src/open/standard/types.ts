/** Validated parameters of an ECMA-376 Standard (CryptoAPI AES) password envelope. */
export interface StandardEncryption {
  /** AES key length in bytes: 16, 24 or 32. */
  keyBytes: number
  /** Password derivation salt. */
  salt: Uint8Array
  /** AES-ECB encrypted random verifier. */
  verifier: Uint8Array
  /** AES-ECB encrypted SHA-1 of the verifier, padded to the AES block size. */
  verifierHash: Uint8Array
}
