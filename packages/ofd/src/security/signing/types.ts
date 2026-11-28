import type { OFDCryptoAlgorithms } from "../algorithms/types";
import type { OFDSealPlacementStamp } from "../placement/types";

/** Options for writing one new signature into a package. */
export interface OFDSignatureDraftOptions {
  /** Document entry to sign; defaults to the first document body. */
  readonly documentPath?: string;
  /** `Seal` for an electronic seal, `Sign` for a plain digital signature. */
  readonly type: "Seal" | "Sign";
  /** Signature algorithm OID written into `SignatureMethod`, such as SM2-with-SM3. */
  readonly signatureMethod: string;
  /** Digest method of the protected files; defaults to SM3. */
  readonly checkMethod?: string;
  /** Digest of the signature description handed to the signing service; defaults to the hash of `signatureMethod`. */
  readonly descriptionDigest?: string;
  /** Appearances; `document` must name the signed document. */
  readonly stamps?: readonly OFDSealPlacementStamp[];
  /** Signing component recorded in `Provider`; defaults to QuireKit. */
  readonly provider?: {
    readonly name: string;
    readonly company?: string;
    readonly version?: string;
  };
  /** Signing time as written in `SignatureDateTime`; defaults to the local time, `YYYY-MM-DD HH:mm:ss`. */
  readonly signedAt?: string;
  /** Whether later signatures may be added without invalidating this one; defaults to true (GB/T 33190 18.1). */
  readonly allowLaterSignatures?: boolean;
  /** Protect all annotations by default, leave only their list mutable with "except-list", or omit all with false. */
  readonly protectAnnotations?: boolean | "except-list";
  /** ID of the signature this one is based on, written as the list entry's `Relative` (GM/T 0099 B.2). */
  readonly relative?: string;
  /** Standalone electronic seal data, written beside the description and referenced from `Seal/BaseLoc`. */
  readonly seal?: Uint8Array;
  /** QuireKit visible SignedData appearance, saved beside the description and protected in References. */
  readonly appearance?: { readonly format: "png" | "jpg"; readonly data: Uint8Array };
  /** Algorithms used for digests; defaults to the built-in set. */
  readonly algorithms?: OFDCryptoAlgorithms;
}

/** A signature written except for its value, awaiting the signing service. */
export interface OFDPreparedSignature {
  /** New ID in the signature list. */
  readonly id: string;
  /** Signed Document entry. */
  readonly documentPath: string;
  /** Signature description entry. */
  readonly signaturePath: string;
  /** Entry the signed value will occupy. */
  readonly signedValuePath: string;
  /** Exact signature description bytes to sign. */
  readonly description: Uint8Array;
  /** Digest of the description under `digestMethod`, for services that sign digests. */
  readonly digest: Uint8Array;
  /** Digest algorithm OID of `digest`. */
  readonly digestMethod: string;
  /** Protected package entries, in reference order. */
  readonly references: readonly string[];
  /** Every package entry of the signed result except the signed value. */
  readonly entries: ReadonlyMap<string, Uint8Array>;
}
