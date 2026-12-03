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
