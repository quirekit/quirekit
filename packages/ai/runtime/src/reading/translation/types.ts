import type { QuireAiModelPort } from "../../manager/transform/types";
import type { QuireAiPageCitation } from "../types";

/** Source text at a precise UTF-16 offset in the captured physical page or excerpt. */
export interface QuireAiPageTranslationExcerpt {
  /** UTF-16 offset in the string supplied by the host. */
  readonly start: number;
  /** Exact source characters in reading order. */
  readonly source: string;
}

/** One translated excerpt, linked to source data kept by the host and runtime. */
export interface QuireAiPageTranslationFragment extends QuireAiPageTranslationExcerpt {
  /** Model translation in the requested language. */
  readonly translation: string;
}

/** Outcome for one physical page in scope. */
export interface QuireAiPageTranslation {
  /** Zero-based physical page index. */
  readonly page: number;
  /** Coverage of the captured text, including unavailable and partially translated pages. */
  readonly state: "translated" | "empty" | "incomplete";
  /** Verified response entries in original source order. */
  readonly fragments: readonly QuireAiPageTranslationFragment[];
}

/** Read-only input for a user-initiated translation. */
export interface QuireAiPageTranslationSource {
  /** Number of physical pages in the captured revision. */
  readonly pages: number;
  /** Optional scope with one contiguous quotation per selected physical page. */
  readonly selection?: readonly QuireAiPageCitation[];
  /** BCP 47 target language tag. */
  readonly targetLanguage: string;
  /** Reads original Unicode from a physical page when translating the whole document. */
  readonly readPage: (page: number) => Promise<string>;
  /** Optional native layout paragraphs. Their offsets remain owned by the host for a derived copy. */
  readonly readExcerpts?: (page: number) => Promise<readonly QuireAiPageTranslationExcerpt[]>;
  /** Publishes each finished page, possibly before a preceding page has completed. */
  readonly onPage: (result: QuireAiPageTranslation) => void;
  /** Cancellation on demand or before switching the source revision. */
  readonly signal: AbortSignal;
}

/** Translation input with the host's configured completion model. */
export interface QuireAiPageTranslationRequest extends QuireAiPageTranslationSource {
  /** Completion port that translates bounded groups of original text. */
  readonly model: QuireAiModelPort;
}
