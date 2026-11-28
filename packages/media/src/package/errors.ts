import type { QuireDocumentPackageErrorCode } from "./types";

/** Failure to read a QuireKit document package, with a stable reason code. */
export class QuireDocumentPackageError extends Error {
  /** Stable reason code. */
  readonly code: QuireDocumentPackageErrorCode;

  /**
   * @param code - Stable reason code.
   * @param message - Human-readable detail.
   */
  constructor(code: QuireDocumentPackageErrorCode, message: string) {
    super(message);
    this.name = "QuireDocumentPackageError";
    this.code = code;
  }
}
