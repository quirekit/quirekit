/** Parsed, bounded Office Agile envelope. No workbook or document interpretation has occurred. */
export interface EncryptedOfficePackage {
  /** @param password - Exact opening password. @param signal - Application lifetime. @returns Authenticated ZIP and its saving authority. */
  unlock(password: string, signal?: AbortSignal): Promise<UnlockedOfficePackage>
}

/** Local encryption authority for a package opened with a verified password. */
export interface UnlockedOfficePackage {
  /** Authenticated original Office ZIP bytes. */
  readonly bytes: Uint8Array
  /** @param bytes - Replacement Office ZIP. @param signal - Lifetime of the save. @returns CFB with a fresh Agile envelope for the same password. */
  protect(bytes: Uint8Array, signal?: AbortSignal): Promise<Uint8Array>
  /** Releases the in-memory package key. */
  release(): void
}

/** Source selected by its container. The existing format reader validates the document inside. */
export type WordFile =
  | {
    /** Existing parser to use for these bytes. */
    readonly format: 'doc' | 'docx'
    /** Original caller-owned bytes. */
    readonly bytes: Uint8Array
  }
  | {
    /** An encrypted OOXML package using a supported password scheme. */
    readonly format: 'encrypted-docx'
    /**
     * Authenticates one supplied password and the complete encrypted stream.
     * @param password - Exact opening password, including whitespace.
     * @param signal - Optional lifetime of this attempt.
     * @returns Original OOXML ZIP, only after successful verification.
     */
    decrypt(password: string, signal?: AbortSignal): Promise<Uint8Array>
  }
