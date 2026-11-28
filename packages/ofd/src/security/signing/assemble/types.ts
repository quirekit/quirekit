import type { OFDCryptoAlgorithms } from "../../algorithms/types";

/**
 * Signs an original message with the signer's key. The signer applies the algorithm's own preprocessing: SM2 computes
 * the Z value and SM3 digest (GB/T 35276), RSA hashes with SHA-256 and pads with PKCS #1 v1.5.
 * @param message - Exact bytes to sign.
 * @returns Signature value: DER `SEQUENCE { r, s }` for SM2, the raw block for RSA.
 */
export type OFDMessageSigner = (message: Uint8Array) => Promise<Uint8Array>;

/** Common inputs of signed-value assembly. */
export interface OFDSignedValueAssembly {
  /** Signature description bytes being signed. */
  readonly description: Uint8Array;
  /** Signer certificate, DER. */
  readonly certificate: Uint8Array;
  /** Signature algorithm OID. */
  readonly algorithm: string;
  /** Signs the to-be-signed structure. */
  readonly sign: OFDMessageSigner;
  /** Signing time; defaults to now. */
  readonly signedAt?: Date;
  /** Algorithms for the description digest; defaults to the built-in set. */
  readonly algorithms?: OFDCryptoAlgorithms;
}

/** Inputs of GB/T 38540 electronic-seal assembly. */
export interface OFDSealSignatureAssembly extends OFDSignedValueAssembly {
  /** The electronic seal (`SESeal`, version 4 or 5) issued by the seal maker. */
  readonly seal: Uint8Array;
  /** Package path of the signature description, recorded as `propertyInfo`. */
  readonly propertyInfo: string;
  /**
   * Optional timestamp over the signature value.
   * @param signature - Signature value.
   * @returns Timestamp token.
   */
  readonly timestamp?: (signature: Uint8Array) => Promise<Uint8Array>;
}

/** Inputs of CMS SignedData assembly. */
export interface OFDSignedDataAssembly extends OFDSignedValueAssembly {
  /** Further certificates to carry, such as intermediates. */
  readonly chain?: readonly Uint8Array[];
  /**
   * Optional timestamp over the signature value, carried as the unsigned `timeStampToken` attribute.
   * @param signature - Signature value.
   * @returns Timestamp token.
   */
  readonly timestamp?: (signature: Uint8Array) => Promise<Uint8Array>;
}
