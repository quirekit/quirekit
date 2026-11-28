import type { OFDBox } from "../../model";
import type { OFDMedicalIdentity } from "../types";

/** Stable key for idempotent archival of one verified signed edition. */
export interface OFDMedicalArchiveKey
  extends Pick<OFDMedicalIdentity, "institutionId" | "patientId" | "encounterId" | "documentId" | "revision"> {
  /** SM3 of the exact delivery. */ readonly digest: string;
}

/** Durable acknowledgement returned by the hospital archive. */
export interface OFDMedicalArchiveReceipt extends OFDMedicalArchiveKey {
  /** Identifier issued by the archive. */ readonly archiveId: string;
  /** Archival instant with timezone. */ readonly archivedAt: string;
}

/** Hospital archive implementation commits bytes and its receipt atomically, reusing the digest on retry. */
export type OFDMedicalArchiveStore = (request: {
  readonly bytes: Uint8Array;
  readonly expected: OFDMedicalArchiveKey;
  readonly signal?: AbortSignal;
}) => Promise<OFDMedicalArchiveReceipt>;

/** Visible or OCR paper location, or a signed note matched in the selected edition. */
export interface OFDMedicalSearchHit {
  /** Source of the match. */ readonly kind: "paper" | "annotation";
  /** Native object or annotation ID. */ readonly id: string;
  /** Page ID in this edition. */ readonly pageId: string;
  /** Physical rectangle in millimetres. */ readonly boundary: OFDBox;
  /** Searchable text. */ readonly text: string;
}

/** Hospital-provided decryption of a temporary transport envelope with its authorized keys. */
export type OFDMedicalDecryptor = (
  bytes: Uint8Array,
  expected: OFDMedicalArchiveKey,
  signal?: AbortSignal
) => Promise<Uint8Array>;
