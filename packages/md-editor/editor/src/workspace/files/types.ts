import type { MdDocxDiagnostic } from "../../docx/types";

/** Immutable progress of one local import or export. The Markdown editor is not mutated until confirmation. */
export interface MdFilePreview {
  /** A read, conversion or commit is still pending. */
  readonly busy: boolean;
  /** Source may be edited, or artifact is available for download. */
  readonly ready: boolean;
  /** Reviewed Markdown draft. */
  readonly body: string;
  /** Converted document displayed by this preview only. */
  readonly data?: Uint8Array;
  /** Non-default name returned by the template provider. */
  readonly templateName?: string;
  /** Total number of printed pages, when reported. */
  readonly pages?: number;
  /** Conversion losses and recoverable issues, in their original order. */
  readonly diagnostics: readonly MdDocxDiagnostic[];
  /** A localized error key or the installed converter's format-specific message. */
  readonly error?: "fileError" | "wordStrictError" | "unavailableExportStyle" | "rejected" | "conversion";
}
