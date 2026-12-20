import type { OFDSignedValueFormat } from "../types";

/** One signature value and the message and key it covers. */
export interface SignedValueSignature {
  /** Signature algorithm identifier. */
  readonly algorithm: string;
  /** DER certificate holding the public key. */
  readonly certificate: Uint8Array;
  /** Exact signed message. */
  readonly message: Uint8Array;
  /** Signature bytes. */
  readonly signature: Uint8Array;
}

/** Evidence decoded from a signed value file, before any cryptographic check. */
export interface SignedValueEvidence {
  /** Recognized encoding. */
  readonly format: OFDSignedValueFormat;
  /** GB/T 35275 ContentInfo and data identifiers with one SM2/SM3 signer. Format evidence only. */
  readonly sm2SignedData?: boolean;
  /** Signer's signature over the signature description. */
  readonly signer: SignedValueSignature;
  /** Other certificates carried by the value. */
  readonly chain: readonly Uint8Array[];
  /** Digest of the signature description recorded inside the signed message, with its algorithm. */
  readonly boundDigest?: { readonly algorithm: string; readonly value: Uint8Array };
  /** Content embedded in the value that must equal the signature description. */
  readonly boundContent?: Uint8Array;
  /** Whether the signature covers the signature description bytes directly. */
  readonly signsDescription: boolean;
  /** Signing time as written. */
  readonly signedAt?: string;
  /** Timestamp token. */
  readonly timestamp?: Uint8Array;
  /** Electronic seal facts. */
  readonly seal?: {
    /** Seal name. */
    readonly name?: string;
    /** Seal identifier. */
    readonly id?: string;
    /** Seal maker's signature over the seal, when the structure carries one. */
    readonly maker?: SignedValueSignature;
    /** Creation time as written. */
    readonly createdAt?: string;
    /** Start of validity as written. */
    readonly validFrom?: string;
    /** End of validity as written. */
    readonly validTo?: string;
    /** Certificates allowed to sign with the seal (`certListType` 1), or their digests (`certListType` 2), when readable. */
    readonly signers?: OFDSealSignerList;
    /** Timestamp token over the maker's signature value (version 5 `timeStamp [1]`, GM/T 0031-2025). */
    readonly timestamp?: Uint8Array;
  };
}

/** Signer certificate list of an electronic seal (GB/T 38540 6.1.2.4). */
export type OFDSealSignerList =
  | { /** DER certificates. */ readonly certificates: readonly Uint8Array[] }
  | {
      /** Certificate digests with the digest named by the producer. */
      readonly digests: readonly {
        readonly algorithm: string;
        readonly value: Uint8Array;
      }[];
    };
