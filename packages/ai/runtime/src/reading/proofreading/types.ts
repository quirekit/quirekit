import type { QuireAiModelPort } from "../../manager/transform/types";
import type { QuireAiPageCitation } from "../types";

/** Kind of proposed correction in a fixed-page document. */
export type QuireAiProofreadingKind = "word" | "grammar" | "punctuation" | "consistency";

/** One proposed change with a verified original and nearby context on the same physical page. */
export interface QuireAiPageProofreadingIssue extends QuireAiPageCitation {
  /** Verbatim context that contains the quote exactly once. */
  readonly context: string;
  /** Text to put in place of the quote. An empty string proposes removing it. */
  readonly replacement: string;
  /** Classification used to review the suggestion. */
  readonly kind: QuireAiProofreadingKind;
  /** Brief reason in the document's language. */
  readonly reason: string;
}

/** Read-only source for one explicitly requested proofreading run. */
export interface QuireAiPageProofreadingSource {
  /** Number of physical pages in the captured revision. */
  readonly pages: number;
  /** Reads Unicode from one zero-based physical page. */
  readonly readPage: (page: number) => Promise<string>;
  /** Reports the verified entries and coverage after each completed batch. */
  readonly onProgress?: (report: QuireAiPageProofreadingReport) => void;
  /** Cancellation on dismissal or when the source revision changes. */
  readonly signal: AbortSignal;
}

/** Verified suggestions and coverage after inspecting the whole requested source. */
export interface QuireAiPageProofreadingReport {
  /** Checked proposals in physical page order. */
  readonly issues: readonly QuireAiPageProofreadingIssue[];
  /** Physical pages that contained text and were checked. */
  readonly checkedPages: number;
  /** Physical pages without available text. */
  readonly skippedPages: number;
  /** Pages whose model response could not be checked even after retrying. */
  readonly failedPages: number;
  /** Suggestions that failed the evidence or format check. */
  readonly discarded: number;
  /** More verified suggestions were found than can be shown in one report. */
  readonly truncated: boolean;
}

/** Captured text with the host's configured completion port. */
export interface QuireAiPageProofreadingRequest extends QuireAiPageProofreadingSource {
  /** Shared completion port for checking the document. */
  readonly model: QuireAiModelPort;
}

/** One bounded request and the physical pages whose final fragments it contains. */
export interface ProofreadingBatch {
  /** Exact source excerpts sent in this request. */
  readonly fragments: readonly QuireAiPageCitation[];
  /** Pages read completely once this batch's excerpts have been checked. */
  readonly endings: readonly number[];
}
