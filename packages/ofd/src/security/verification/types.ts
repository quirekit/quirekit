import type { OFDCryptoAlgorithms } from "../algorithms/types";

/** Public key read from a certificate. */
export interface OFDPublicKey {
  /** SubjectPublicKeyInfo algorithm OID, such as ecPublicKey or rsaEncryption. */
  readonly algorithm: string;
  /** Curve or parameter OID, when the algorithm names one. */
  readonly parameters?: string;
  /** Raw public key bits. */
  readonly key: Uint8Array;
  /** Complete DER SubjectPublicKeyInfo. */
  readonly spki: Uint8Array;
}

/** Certificate facts; trust is decided by the host. */
export interface OFDCertificateInfo {
  /** Complete DER certificate. */
  readonly der: Uint8Array;
  /** Serial number in lowercase hexadecimal. */
  readonly serialNumber: string;
  /** Issuer name, most specific attribute first. */
  readonly issuer: string;
  /** Subject name, most specific attribute first. */
  readonly subject: string;
  /** Start of validity as written (UTCTime or GeneralizedTime). */
  readonly notBefore: string;
  /** End of validity as written. */
  readonly notAfter: string;
  /** Subject public key. */
  readonly publicKey: OFDPublicKey;
  /** Key usages named by RFC 5280, such as `digitalSignature` and `nonRepudiation`, when the certificate declares them. */
  readonly keyUsage?: readonly string[];
  /** Extended key usage OIDs, such as `1.3.6.1.5.5.7.3.8` for timestamping, when the certificate declares them. */
  readonly extendedKeyUsage?: readonly string[];
}

/** Files one signature protects. */
export interface OFDSignatureProtection {
  /** Signature ID in the signature list. */
  readonly id: string;
  /** Signature description entry, matching `OFDSignatureVerification.signaturePath`. */
  readonly signaturePath: string;
  /** Protected package entries, normalized without a leading slash. */
  readonly paths: readonly string[];
}

/** Package reader used by verification; `OFDSourceDocument` satisfies it, including unsaved edits. */
export interface OFDSignatureEntrySource {
  /**
   * Reads a current package entry.
   * @param path - Normalized package path without a leading slash.
   * @returns Entry bytes, or undefined when absent.
   */
  readEntry(path: string): Uint8Array | undefined;
}

/** Request passed to the host's certificate policy. */
export interface OFDCertificateCheckRequest {
  /** Certificate to check. */
  readonly certificate: OFDCertificateInfo;
  /** `signer` for the signer certificate; `maker` for an electronic seal's maker certificate (GB/T 38540 6.3 c); defaults to `signer`. */
  readonly role?: "signer" | "maker";
  /** Other certificates carried by the signed value, in file order. */
  readonly chain: readonly Uint8Array[];
  /** Signing time claimed by the signed value or the signature description, as written; for a maker certificate, the seal's creation time. */
  readonly signedAt?: string;
  /** Timestamp token carried by the signed value, when present. */
  readonly timestamp?: Uint8Array;
  /** Signature identity in the signature list. */
  readonly signatureId: string;
}

/** Local check of a timestamp token over a signature value. */
export interface OFDTimestampCheck {
  /** Whether the token stamps this signature value and the authority's signature verifies. */
  readonly valid: boolean;
  /** Stamped time as written (GeneralizedTime). */
  readonly time?: string;
  /** Timestamp authority certificate; its trust is the host's decision. */
  readonly authority?: OFDCertificateInfo;
  /** Chinese explanation when not valid. */
  readonly reason?: string;
}

/** Local check of the issuer signatures from the signer certificate upwards. */
export interface OFDCertificatePathCheck {
  /** `complete`: verified up to a self-signed certificate; `incomplete`: an issuer certificate is missing; `broken`: an issuer signature fails. */
  readonly status: "complete" | "incomplete" | "broken";
  /** Certificates checked, the signer's included. */
  readonly certificates: number;
  /** Chinese explanation when not complete. */
  readonly reason?: string;
}

/** Host decision about a signer certificate. */
export interface OFDCertificateCheckResult {
  /** Whether the certificate chains to a trusted root and is not revoked for the signing time. */
  readonly trusted: boolean;
  /** Explanation shown when not trusted. */
  readonly reason?: string;
  /** Outcome of building the chain to a trust anchor, when the host reports it separately. */
  readonly chain?: "valid" | "invalid" | "unknown";
  /** Revocation status at the signing time, when the host reports it separately. */
  readonly revocation?: "good" | "revoked" | "unknown";
  /** Further facts for display, such as the trust anchor or the responder used. */
  readonly detail?: string;
}

/** Options for `verifyOFDSignatures`. */
export interface OFDSignatureVerifyOptions {
  /** Algorithms to use; defaults to the built-in set. */
  readonly algorithms?: OFDCryptoAlgorithms;
  /** Issuer certificates the host holds, such as intermediate and root CA certificates, used to check the certificate path. */
  readonly issuers?: readonly Uint8Array[];
  /**
   * Host certificate policy: chain building, trust anchors, revocation and timestamp checks.
   * Called only after the signature value and every digest verify.
   * @param request - Certificate and signing evidence.
   * @returns Trust decision.
   */
  readonly checkCertificate?: (
    request: OFDCertificateCheckRequest
  ) => OFDCertificateCheckResult | Promise<OFDCertificateCheckResult>;
}

/**
 * Overall result of one signature: `valid` passed every check that ran; `modified` protected content changed after
 * signing; `invalid` failed a definite rule such as a certificate or seal outside its validity at the signing time
 * (GB/T 38540 7.3); `unverifiable` could not be checked.
 */
export type OFDSignatureVerificationStatus = "valid" | "modified" | "invalid" | "unverifiable";

/** Signed value encodings recognized by verification. */
export type OFDSignedValueFormat = "SES-V1" | "SES-V4" | "SES-V5" | "CMS" | "unknown";

/** A protected file that no longer matches its recorded digest. */
export interface OFDSignatureChange {
  /** Normalized package path. */
  readonly path: string;
  /** Whether the bytes differ or the file is gone. */
  readonly kind: "changed" | "missing";
}

/** Appearance of a signature on a page. */
export interface OFDSignatureStamp {
  /** StampAnnot ID. */
  readonly id: string;
  /** Referenced page ID. */
  readonly pageRef: string;
  /** Boundary as written, in page millimetres. */
  readonly boundary: string;
}

/** Verification result for one signature. */
export interface OFDSignatureVerification {
  /** True when adding an entry to the declaring index would change a protected file. */
  readonly protectsSignatureList?: boolean;
  /** ID in the signature list. */
  readonly id: string;
  /** Declared type; the schema default is `Seal`. */
  readonly type: "Seal" | "Sign";
  /** Document entry the signature list belongs to. */
  readonly documentPath: string;
  /** Signature description entry. */
  readonly signaturePath: string;
  /** Signed value entry, when the description could be read. */
  readonly signedValuePath?: string;
  /** Overall result. */
  readonly status: OFDSignatureVerificationStatus;
  /** Chinese explanation for `modified`, `invalid` and `unverifiable`. */
  readonly reason?: string;
  /** Protected files whose digest no longer matches, including the signature description itself. */
  readonly changes: readonly OFDSignatureChange[];
  /** Whether the signature value matched the signature description; undefined when it could not be checked. */
  readonly signatureValueValid?: boolean;
  /** Recognized signed value encoding. */
  readonly format: OFDSignedValueFormat;
  /** GB/T 35275 ContentInfo and data identifiers with one SM2/SM3 signer. Format evidence only. */
  readonly sm2SignedData?: boolean;
  /** Digest algorithm of the protected file list, as written. */
  readonly checkMethod?: string;
  /** Signature algorithm identifier of the signed value. */
  readonly signatureAlgorithm?: string;
  /** Digest of the signature description carried by the signed value, when present. Check status before relying on it. */
  readonly signedDigest?: {
    /** Digest algorithm identifier, as declared in the signed value. */
    readonly algorithm: string;
    /** Lowercase hexadecimal digest of the signed description, separate from the ZIP digest. */
    readonly hex: string;
  };
  /** Signer certificate. */
  readonly signer?: OFDCertificateInfo;
  /** Signing time claimed by the signed value or description, as written. */
  readonly signedAt?: string;
  /** Electronic seal facts, for `Seal` signatures. */
  readonly seal?: {
    /** Seal name. */
    readonly name?: string;
    /** Seal identifier. */
    readonly id?: string;
    /** Whether the seal maker's signature over the seal verified. */
    readonly makerSignatureValid?: boolean;
    /** Seal maker certificate. */
    readonly maker?: OFDCertificateInfo;
    /** Seal creation time as written. */
    readonly createdAt?: string;
    /** Start of the seal's validity as written. */
    readonly validFrom?: string;
    /** End of the seal's validity as written. */
    readonly validTo?: string;
    /** Whether the seal carries a timestamp over the maker's signature (GM/T 0031-2025 version 5). */
    readonly timestamp: boolean;
    /**
     * Local check of the seal timestamp against the maker's signature value. It is reported only and does not change
     * `status`, because the rule that applies to it has not been confirmed against the GM/T 0031-2025 text.
     */
    readonly timestampCheck?: OFDTimestampCheck;
  };
  /** Whether a timestamp token is carried. */
  readonly timestamp: boolean;
  /** Local check of the timestamp token, when one is carried; trusting the authority is the host's decision. */
  readonly timestampCheck?: OFDTimestampCheck;
  /** Local check of the issuer signatures from the signer certificate up through the carried certificates. */
  readonly certificatePath?: OFDCertificatePathCheck;
  /** Host certificate decision; `unchecked` when no policy was supplied or checking did not apply. */
  readonly certificate: "unchecked" | "trusted" | "untrusted";
  /** Complete host answer, present only when the certificate policy ran. */
  readonly certificateCheck?: OFDCertificateCheckResult;
  /**
   * Host decision about the seal maker's certificate. GB/T 38540 7.3 d) 2) records a maker certificate failure as a
   * notice rather than failing the signature, so it does not change `status`.
   */
  readonly makerCertificateCheck?: OFDCertificateCheckResult;
  /** Appearances on pages. */
  readonly stamps: readonly OFDSignatureStamp[];
  /** ID of the signature this one is based on; it is valid only when that one is (GM/T 0099 B.2). */
  readonly relative?: string;
}

/** Results for every signature in the package, in list order. */
export interface OFDSignatureVerificationReport {
  /** One entry per signature. */
  readonly signatures: readonly OFDSignatureVerification[];
}
