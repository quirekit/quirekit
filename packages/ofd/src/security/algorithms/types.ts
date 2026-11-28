import type { OFDPublicKey } from "../verification/types";

/** Digest algorithm an application can register for OFD verification. */
export interface OFDDigestImplementation {
  /** Identifiers this implementation answers to: OIDs and names as they appear in OFD files, compared case-insensitively. */
  readonly names: readonly string[];
  /**
   * Digests one complete byte sequence.
   * @param data - Bytes to digest.
   * @returns Digest bytes.
   */
  digest(data: Uint8Array): Uint8Array | Promise<Uint8Array>;
}

/** Input to a signature-value check. */
export interface OFDSignatureVerificationInput {
  /** Original signed message; the verifier applies its own digest and preprocessing. */
  readonly data: Uint8Array;
  /** Signature value bytes as stored in the signed value. */
  readonly signature: Uint8Array;
  /** Public key from the signer certificate. */
  readonly publicKey: OFDPublicKey;
}

/** Signature algorithm an application can register for OFD verification. */
export interface OFDSignatureVerifierImplementation {
  /** Identifiers this implementation answers to: OIDs and names, compared case-insensitively. */
  readonly names: readonly string[];
  /**
   * Checks one signature value.
   * @param input - Message, signature and public key.
   * @returns Whether the signature matches; throws when the key or encoding is unusable.
   */
  verify(input: OFDSignatureVerificationInput): boolean | Promise<boolean>;
}

/** Options for assembling the algorithms used by verification. */
export interface OFDCryptoAlgorithmOptions {
  /** Additional digests; a name already used by a built-in replaces it. */
  readonly digests?: readonly OFDDigestImplementation[];
  /** Additional signature verifiers; a name already used by a built-in replaces it. */
  readonly verifiers?: readonly OFDSignatureVerifierImplementation[];
  /** Whether to start from the built-in SM3, SHA-2, SHA-1, MD5, SM2, RSA and NIST ECDSA implementations; defaults to true. */
  readonly builtins?: boolean;
}

/** Resolved algorithm lookup used by verification. */
export interface OFDCryptoAlgorithms {
  /**
   * Finds a digest by identifier.
   * @param name - OID or name from the file.
   * @returns Implementation, or undefined when none is registered.
   */
  digest(name: string): OFDDigestImplementation | undefined;
  /**
   * Finds a signature verifier by identifier.
   * @param name - OID or name from the file.
   * @returns Implementation, or undefined when none is registered.
   */
  verifier(name: string): OFDSignatureVerifierImplementation | undefined;
}
