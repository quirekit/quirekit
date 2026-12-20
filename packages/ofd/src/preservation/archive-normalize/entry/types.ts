/** Private input to the authorized encryption provider. The provider owns authentication and key recovery. */
export interface OFDArchiveDecryptRequest {
  /** Operation ID in the encryption list. */
  readonly id: string;
  /** Provider name recorded by the producer. */
  readonly provider: string;
  /** Mapping or content decryption. */
  readonly purpose: "mapping" | "entry";
  /** Original package path without leading slash. */
  readonly path: string;
  /** Independent copy of the XML envelope for protocol-specific metadata. */
  readonly envelope: Uint8Array;
  /** Wrapped key descriptor for this operation or member. */
  readonly seed: Uint8Array;
  /** Ciphertext copy. */
  readonly bytes: Uint8Array;
}

/** Return authenticated plaintext only. Reject on missing authority, unsupported scheme or failed authentication. */
export type OFDArchiveDecryptor = (request: OFDArchiveDecryptRequest) => Promise<Uint8Array>;
