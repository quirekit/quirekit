import type { OFDBox } from "../../model/types";
import type { OFDSealPlacementStamp } from "../placement/types";
import type { OFDSignatureVerificationReport, OFDSignatureVerifyOptions } from "../verification/types";

/** A single approved whole-file signing operation, independent of the transport. */
export interface OFDDocumentSealRequest {
  /** Unsigned OFD, including the edits to sign. */
  readonly bytes: Uint8Array;
  /** One full electronic seal in OFD coordinates. */
  readonly stamp: OFDSealPlacementStamp;
  /** Cancels the wait. A remote operation may already have taken effect. */
  readonly signal?: AbortSignal;
}

/** Geometry resolved locally from the actual file, never supplied by a remote caller. */
export interface OFDDocumentSealUpload extends OFDDocumentSealRequest {
  /** One-based page number in document order. */
  readonly pageNumber: number;
  /** Physical page in millimetres. */
  readonly pageSize: OFDBox;
  /** Seal rectangle in millimetres, measured from the upper left. */
  readonly boundary: OFDBox;
}

/** Host policy and transport for signing an entire OFD with one seal. */
export interface OFDDocumentSealOptions {
  /** Exact public DER certificate of the authorized signer, supplied independently of the response. */
  readonly certificate: Uint8Array;
  /** Expected signature algorithm OID. */
  readonly algorithm: string;
  /** Optional identifier inside the signed SESeal, independent of the service's record ID. */
  readonly expectedSealId?: string;
  /** Optional host trust and revocation policy. Without it trust remains unchecked. */
  readonly checkCertificate?: OFDSignatureVerifyOptions["checkCertificate"];
  /**
   * Submits the complete unsigned file exactly once.
   * @param input - Isolated bytes and verified geometry.
   * @returns Complete signed OFD bytes.
   */
  sign(input: OFDDocumentSealUpload): Promise<Uint8Array>;
}

/** Validated whole-file result, including the separate certificate decision. */
export interface OFDDocumentSealResult {
  /** Exact received package without repacking. */
  readonly bytes: Uint8Array;
  /** Only signature in this initial signing. */
  readonly signatureId: string;
  /** Time from the signed evidence. */
  readonly signedAt: Date;
  /** Verification of the returned bytes. */
  readonly report: OFDSignatureVerificationReport;
}
