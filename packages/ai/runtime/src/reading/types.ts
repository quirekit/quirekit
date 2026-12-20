import type { QuireAiModelPort } from "../manager/transform/types";
import type { QuireDocumentCaptureOptions, QuireDocumentSelectionSource } from "../document-sdk/types";
import type { QuireAiPageEditingSource } from "./editing/types";

/** User-selected task for the original text of a fixed-page document. */
export type QuireAiPageReadingMode = "question" | "summary" | "explain" | "rewrite" | "continue";

/** A verifiable quotation in the original document. */
export interface QuireAiPageCitation {
  /** Zero-based physical page index. */
  readonly page: number;
  /** Verbatim excerpt, with whitespace optionally normalized. */
  readonly quote: string;
}

/** Earlier question and answer supplied as conversational context for the same source. */
export interface QuireAiPageReadingTurn {
  /** Earlier question from the reader. */
  readonly question: string;
  /** Earlier answer, used as context rather than page evidence. */
  readonly answer: string;
}

/** Capture port for a fixed-page reader driven by explicit user actions. */
export interface QuireAiPageReadingSessionOptions<Source> {
  /** Stable document scope shared by the native transcript and the displayed conversation. */
  readonly documentId?: string | undefined;
  /** Captures the revision and private target before a request runs or enters the queue. */
  readonly capture: (options?: QuireDocumentCaptureOptions) => {
    /** Accepted revision at capture. */
    readonly revision: string;
    /** Private source used by the request's host. */
    readonly source: Source;
    /** Native page authority for an explicit command turn. */
    readonly editing?: QuireAiPageEditingSource | undefined;
  };
  /** @returns Whether the editor currently accepts writes. */
  readonly canEdit?: () => boolean;
  /** Optional selected excerpt shown by the shared composer. */
  readonly selectionReference?: QuireDocumentSelectionSource;
}

/** Inputs made available by the host for one explicit reading action. */
export interface QuireAiPageReadingSource {
  /** Action requested by the reader. */
  readonly mode: QuireAiPageReadingMode;
  /** Reader's question for question mode. */
  readonly question?: string;
  /** Recent discussion about the same revision, used only to understand the question. */
  readonly conversation?: readonly QuireAiPageReadingTurn[];
  /** Reader's optional instructions for the proposed rewrite of the selected text. */
  readonly rewriteInstruction?: string;
  /** Reader's optional instructions for the text to append after the selection. */
  readonly continuationInstruction?: string;
  /** Source-language excerpts when the reader selected text. */
  readonly selection?: readonly QuireAiPageCitation[];
  /** Number of physical pages in the captured revision. */
  readonly pages: number;
  /** Extracts Unicode from one zero-based physical page on demand. */
  readonly readPage: (page: number) => Promise<string>;
  /** Canceled on dismissal or when the captured revision changes. */
  readonly signal: AbortSignal;
  /** Adds a thematic overview after verifying the sections of a whole-document summary. */
  readonly includeOverview?: boolean;
  /** Publishes an accepted summary section and the deduplicated citations verified so far. */
  readonly onSummarySection?: (section: QuireAiPageSummarySection, citations: readonly QuireAiPageCitation[]) => void;
}

/** Result bounded to evidence verified against the original page text. */
export interface QuireAiPageReadingResult {
  /** Answer for the reader. Empty when the supplied text gives insufficient evidence. */
  readonly answer: string;
  /** Verbatim, navigable supporting quotations. */
  readonly citations: readonly QuireAiPageCitation[];
  /** Replacement for the selected text, offered for user review in rewrite mode. */
  readonly replacement?: string;
  /** New text to insert after the selection, including any required leading whitespace. */
  readonly continuation?: string;
  /** Evidence and coverage for a document summary. */
  readonly summary?: QuireAiPageSummary;
  /** Restricted evidence used for a question, when the full ordered analysis was unnecessary. */
  readonly questionScope?: QuireAiPageQuestionScope;
}

/** Physical scope of a question, distinct from the citations actually returned. */
export type QuireAiPageQuestionScope =
  | { /** The reader expressly limited the answer to these pages. */ readonly kind: "range";
      /** Non-overlapping physical spans used by the answer. */ readonly ranges: readonly QuireAiPageRange[] }
  | { /** Local retrieval selected excerpts from the document. */ readonly kind: "retrieval";
      /** Physical pages whose original excerpts were shown to the model. */ readonly pages: readonly number[] };

/** Inclusive span in the captured physical page order. */
export interface QuireAiPageRange {
  /** Zero-based first page. */
  readonly first: number;
  /** Zero-based last page. */
  readonly last: number;
}

/** Verified content from one bounded group of original page fragments. */
export interface QuireAiPageSummarySection extends QuireAiPageRange {
  /** Summary of the supplied fragments. */
  readonly answer: string;
  /** Citations checked against those fragments. */
  readonly citations: readonly QuireAiPageCitation[];
}

/** One theme backed by quotations already checked against the original page text. */
export interface QuireAiPageSummaryTopic {
  /** Short theme heading. */
  readonly title: string;
  /** Concise statement supported by the attached evidence. */
  readonly text: string;
  /** The retained original quotations for this theme. */
  readonly citations: readonly QuireAiPageCitation[];
}

/** A synthesized statement backed by quotations already checked against the original page text. */
export interface QuireAiPageSummaryStatement {
  /** Plain-text statement. */
  readonly text: string;
  /** The retained original quotations supporting it. */
  readonly citations: readonly QuireAiPageCitation[];
}

/** The final synthesis of the whole document. */
export interface QuireAiPageOverview {
  /** What the document is and concludes. */
  readonly abstract: QuireAiPageSummaryStatement;
  /** Key points that add to the abstract. */
  readonly topics: readonly QuireAiPageSummaryTopic[];
}

/** Independently verifiable parts of a document summary. */
export interface QuireAiPageSummary {
  /** Retained sections in the order their source was read; intermediate material for the overview. */
  readonly sections: readonly QuireAiPageSummarySection[];
  /** What the whole document is and concludes, synthesized from every section, when synthesis succeeds. */
  readonly abstract?: QuireAiPageSummaryStatement;
  /** Key points accompanying the abstract, when synthesis succeeds. */
  readonly overview?: readonly QuireAiPageSummaryTopic[];
  /** A requested synthesis was unavailable while its original sections remain valid. */
  readonly overviewUnavailable?: true;
  /** Physical pages with at least one fragment whose summary could not be verified. */
  readonly unverified: readonly QuireAiPageRange[];
  /** Physical pages skipped because the reader had no extractable or recognized text. */
  readonly withoutText?: readonly QuireAiPageRange[];
}

/** Model port supplied by the host alongside the read-only source. */
export interface QuireAiPageReadingRequest extends QuireAiPageReadingSource {
  /** Shared completion port used for this task. */
  readonly model: QuireAiModelPort;
}
