/** Exact text target in an immutable fixed-page revision. */
export interface QuireAiPageTextEdit {
  /** Zero-based physical page. */
  readonly page: number;
  /** Verbatim text previously read by the model. */
  readonly quote: string;
  /** One-based occurrence in the native page, when specified. */
  readonly occurrence?: number | undefined;
  /** Authored text for this command, including an empty replacement for deletion. */
  readonly replacement: string;
}

/** An independently bound native command that has yet to write. */
export interface QuireAiPageTextCandidate {
  /** Exact confirmed original text. */
  readonly before: string;
  /** Resulting text at the quoted location, including retained source for an insertion. */
  readonly after: string;
  /** @param signal Lifetime of the authorized command. @returns The published revision, or undefined on refusal. */
  apply(signal: AbortSignal): Promise<string | undefined>;
}

/** Text operations the fixed-page AI runtime can offer against an exact quotation. */
export type QuireAiPageTextCommandName = "replace_text" | "insert_text_after";

/** Capability attached to the native preparation function using the shared command description. */
export interface QuireAiPageTextCommandDescriptor {
  /** The fixed-page operation whose input and review are defined by the AI runtime. */
  readonly name: QuireAiPageTextCommandName;
}

/** @param target Exact page and requested occurrence. @param signal Lifetime of the proposed edit.
 * @returns A reviewable candidate or the native reason it cannot be targeted.
 */
export type QuireAiPageTextCommand = (target: QuireAiPageTextEdit, signal: AbortSignal) =>
  Promise<QuireAiPageTextCandidate | "ambiguous" | "missing" | "protected" | "fixed-line" | "unverified-edit" | undefined>;

/** Captured authority for the document tools in one editing turn. */
export interface QuireAiPageEditingSource {
  /** Zero-based physical page displayed at capture. */
  readonly page: number;
  /** Number of physical pages. */
  readonly pages: number;
  /** @returns Whether the source still owns the accepted editor revision. */
  current(): boolean;
  /** @param page Zero-based physical page. @param signal Lifetime of this page read. @returns Exact readable text. */
  readPage(page: number, signal: AbortSignal): Promise<string>;
  /** @param page - Zero-based physical page. @param signal - Lifetime of this read.
   * @returns A PNG from this revision, without the selection or editor controls.
   */
  readonly picturePage?: ((page: number, signal: AbortSignal) => Promise<Uint8Array>) | undefined;
  /** @param page Zero-based physical page. @param occurrence Optional one-based occurrence.
   * @returns A localized description of the location for the review card.
   */
  pageLabel?(page: number, occurrence?: number): string;
  /** Native preparation functions with descriptions, admitted for this revision. */
  readonly commands?: readonly QuireAiPageTextCommand[] | undefined;
}
