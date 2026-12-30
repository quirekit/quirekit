import type { Ref } from "vue";
import type { ClassicEditorDocumentServiceImpact } from "@classic/service";
import type { ClassicEditorDocumentServiceMenuContribution } from "@classic/types";

/** Visual importance of one document-service feedback panel. */
export type ClassicEditorDocumentServiceFeedbackTone =
  | "progress"
  | "success"
  | "info"
  | "warning"
  | "error";

/** One technical record retained for explicit support requests. */
export interface ClassicEditorDocumentServiceFeedbackItem {
  /** Stable warning, diagnostic, or error identity. */
  readonly code: string;
  /** Human-readable detail. */
  readonly message: string;
  /** Optional structural or package location. */
  readonly path?: string | undefined;
  /** Optional diagnostic importance retained for copied reports. */
  readonly severity?: "info" | "warning" | "error" | undefined;
  /** Optional preservation outcome retained for copied reports. */
  readonly disposition?: "preserved" | "approximated" | "rejected" | undefined;
}

/** One explanation of a distinct effect from a document operation. */
export interface ClassicEditorDocumentServiceIssue {
  /** Stable category used to merge messages from repeated occurrences. */
  readonly impact: Exclude<ClassicEditorDocumentServiceImpact, "none"> | "parameter-link";
  /** Localized title for the category. */
  readonly title: string;
  /** Localized effect and action the user can take. */
  readonly description: string;
  /** First admitted position in the affected document, when available. */
  readonly position?: number | undefined;
}

/** Current product-visible document-service feedback. */
export interface ClassicEditorDocumentServiceFeedback {
  /** Document-service operation associated with this feedback. */
  readonly operation?: "import" | "export" | undefined;
  /** Registered document-service identity associated with this feedback. */
  readonly serviceId?: string | undefined;
  /** Visual importance used by accessible styling. */
  readonly tone: ClassicEditorDocumentServiceFeedbackTone;
  /** Localized operation outcome. */
  readonly title: string;
  /** Optional file name or concise supporting detail. */
  readonly summary?: string | undefined;
  /** Optional localized explanation or next step shown with the result. */
  readonly description?: string | undefined;
  /** Condensed effects available in the user-opened result. */
  readonly issues: readonly ClassicEditorDocumentServiceIssue[];
  /** Original technical records retained for copying. */
  readonly items: readonly ClassicEditorDocumentServiceFeedbackItem[];
  /** File operation that can be invoked again by the user. */
  readonly recovery?: ClassicEditorDocumentServiceMenuContribution | undefined;
}

/** Controller returned to the document-service feedback surface. */
export interface ClassicEditorDocumentServiceFeedbackController {
  /** Current feedback, or null when the surface is hidden. */
  readonly feedback: Readonly<Ref<ClassicEditorDocumentServiceFeedback | null>>;
  /** Dismisses the current feedback. */
  dismiss(): void;
}
