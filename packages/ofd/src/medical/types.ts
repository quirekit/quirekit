import type { OFDBox } from "../model";
import type { OFDSignatureVerificationReport, OFDSignatureVerifyOptions } from "../security/verification/types";
import type { OFDMessageSigner } from "../security/signing/assemble/types";

/** Institution-supplied identification of one confirmed clinical revision. */
export interface OFDMedicalIdentity {
  /** Stable identifier of the clinical document across corrections. */ readonly documentId: string;
  /** Patient identity in the institution's namespace. */ readonly patientId: string;
  /** Encounter identifier in the same institution. */ readonly encounterId: string;
  /** Issuing institution identifier or OID. */ readonly institutionId: string;
  /** Confirmed source revision. */ readonly revision: string;
  /** Document title for display and printing. */ readonly title: string;
  /** Clinical document type code. */ readonly documentCode: string;
  /** Responsible person or institution. */ readonly author: string;
  /** Creation instant including offset. */ readonly createdAt: string;
  /** Last confirmation instant including offset. */ readonly modifiedAt: string;
  /** Hospital confidentiality code. */ readonly confidentiality: string;
  /** Clinical retrieval terms supplied for this revision. */ readonly keywords: readonly string[];
}

/** Explicitly admitted internal file, such as a CDA document, PDF or verified original. */
export interface OFDMedicalAttachment {
  /** Unique display name with extension, without directories. */ readonly name: string;
  /** MIME type of the file. */ readonly mediaType: string;
  /** Original file payload. */ readonly bytes: Uint8Array;
}

/** Diagnostically linked evidence, with coordinates on the paper that remain usable offline. */
export interface OFDMedicalMedia {
  /** Unique evidence or series identifier in this delivery. */ readonly studyId: string;
  /** Source patient identifier. */ readonly patientId: string;
  /** Source encounter identifier. */ readonly encounterId: string;
  /** Acquired clinical body part or examination subject. */ readonly bodyPart: string;
  /** Source acquisition time with timezone. */ readonly examinedAt: string;
  /** Display name for the original evidence. */ readonly name: string;
  /** Media type of the source. */ readonly mediaType: string;
  /** Zero-based page index. */ readonly pageIndex: number;
  /** Activation area in page millimetres. */ readonly boundary: OFDBox;
  /** Internal payload or durable hospital PACS address. */ readonly target:
    | { readonly kind: "embedded"; readonly bytes: Uint8Array }
    | { readonly kind: "external"; readonly url: string };
}

/** Inputs to create one new signed delivery file from confirmed paper. */
export interface OFDMedicalIssueInput {
  /** Ordinary single-document fixed paper with embedded resources. */ readonly paper: Uint8Array;
  /** Authoritative identifiers for this revision. */ readonly identity: OFDMedicalIdentity;
  /** Materials authorized for this delivery. */ readonly attachments?: readonly OFDMedicalAttachment[];
  /** Clinical evidence with internal or external page links. */ readonly media?: readonly OFDMedicalMedia[];
}

/** Identity and content digest carried to a remote signing service for audit and retry. */
export interface OFDMedicalSignRequest {
  /** Stable clinical document identity. */ readonly identity: OFDMedicalIdentity;
  /** SM3 of the prepared signature description. */ readonly digest: string;
  /** Exact DER message to sign, including signed attributes for CMS. */ readonly message: Uint8Array;
  /** Cancellation of this operation. */ readonly signal?: AbortSignal;
}

/** Hospital signing service. Private keys remain under the institution's control. */
export interface OFDMedicalSigningService {
  /** DER of the institution-approved signer's certificate. */ readonly certificate: Uint8Array;
  /** Optional intermediate CA certificates for detached SignedData. */ readonly chain?: readonly Uint8Array[];
  /** Official electronic seal for a GB/T 38540 signature, when supplied. */ readonly seal?: Uint8Array;
  /** Optional hospital rule resolving visual stamp positions on this exact frozen revision. */
  readonly placeSeal?: (
    identity: OFDMedicalIdentity,
    pages: readonly { readonly pageId: string; readonly area: OFDBox }[]
  ) => readonly { readonly pageId: string; readonly boundary: OFDBox }[];
  /** Optional hospital or receiving-system validation of the frozen paper, clinical attachments and current version before signing. Throws to stop issuance. */
  readonly validateCandidate?: (request: {
    readonly identity: OFDMedicalIdentity;
    readonly candidate: Uint8Array;
    readonly signal?: AbortSignal;
  }) => Promise<void>;
  /** Signs the given message using SM2 with SM3. */ readonly sign: (
    request: OFDMedicalSignRequest
  ) => Promise<Uint8Array>;
  /** Institution's trust, revocation and signer authorization decision. */ readonly checkCertificate: NonNullable<
    OFDSignatureVerifyOptions["checkCertificate"]
  >;
  /** Optional trusted timestamp service over the signature value. */ readonly timestamp?: OFDMessageSigner;
}

/** A document-level finding available to both workstation and server. */
export interface OFDMedicalFinding {
  /** Category stable across translated messages. */ readonly code: string;
  /** A blocking failure or a check requiring evidence from the receiver. */ readonly level: "error" | "unverified";
  /** Actionable explanation. */ readonly message: string;
  /** Related package entry, when known. */ readonly path?: string;
}

/** Structural, signature and institution-trust results for a particular byte sequence. */
export interface OFDMedicalInspection {
  /** Length of the physical ZIP prefix needed to read the first page and its resource dependencies. */ readonly firstPageBytes?: number;
  /** SM3 of the complete supplied file. */ readonly digest: string;
  /** Verified within the implemented profile, inconclusive, or definitely invalid. */ readonly status:
    | "verified"
    | "unverified"
    | "invalid";
  /** Identity when the QuireKit medical metadata convention can be read. */ readonly identity?: OFDMedicalIdentity;
  /** All findings in processing order. */ readonly findings: readonly OFDMedicalFinding[];
  /** Cryptographic results reported separately for every signature. */ readonly signatures: OFDSignatureVerificationReport;
}

/** A signed artifact, published only after post-sign verification succeeds. */
export interface OFDMedicalDelivery {
  /** Independent file bytes. */ readonly bytes: Uint8Array;
  /** Verification and digest of these exact bytes. */ readonly inspection: OFDMedicalInspection;
}

/** Authorized dated addendum anchored to an existing page of a signed medical file. */
export interface OFDMedicalNote {
  /** Stable page ID from the signed document. */ readonly pageId: string;
  /** Position on the original page in millimetres. */ readonly boundary: OFDBox;
  /** Clinical author. */ readonly author: string;
  /** Instant with timezone. */ readonly time: string;
  /** Reason for the addendum. */ readonly reason: string;
  /** Text recorded verbatim. */ readonly text: string;
}
