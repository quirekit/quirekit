/** Hash algorithms an Agile descriptor may name. */
export type AgileHashName = 'SHA1' | 'SHA256' | 'SHA384' | 'SHA512'

/** AES-CBC key size and hash algorithm of one Agile key declaration. */
export interface AgileScheme {
  /** AES key length in bytes: 16, 24 or 32. */
  keyBytes: number
  /** Hash used for key derivation, IVs, the verifier and the package HMAC. */
  hash: AgileHashName
}

/** Validated parameters of a password-encrypted Agile package. */
export interface AgileEncryption {
  /** Cipher and hash of the package key, from `keyData`. */
  packageScheme: AgileScheme
  /** Cipher and hash of the password key encryptor. */
  passwordScheme: AgileScheme
  /** Package salt used for integrity and segment IVs. */
  packageSalt: Uint8Array
  /** Password derivation salt, also the IV of each password-encrypted field. */
  passwordSalt: Uint8Array
  /** Bounded number of password-hash iterations. */
  spinCount: number
  /** Encrypted random password verifier. */
  verifier: Uint8Array
  /** Encrypted hash of the verifier. */
  verifierHash: Uint8Array
  /** Password-wrapped package key. */
  packageKey: Uint8Array
  /** Encrypted key for the package HMAC. */
  hmacKey: Uint8Array
  /** Encrypted expected HMAC of the entire package stream. */
  hmacValue: Uint8Array
}
