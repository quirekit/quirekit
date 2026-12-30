import { classicParameterLinkNotice, isUnlinkedControl } from "../../service/parameter-links";
import type {
  ClassicEditorDocumentServiceDiagnostic,
  ClassicEditorDocumentServiceErrorDetail,
  ClassicEditorDocumentServiceReportDetail,
  ClassicEditorSettledRevisionKind
} from "@classic/service";
import type {
  BuiltinClassicEditorMessageKey,
  BuiltinClassicEditorMessageParameters
} from "@classic/localization";
import type {
  ClassicEditorDocumentServiceFeedback,
  ClassicEditorDocumentServiceIssue
} from "./types";

/** Product localization resolver used by feedback model builders. */
export type ClassicEditorFeedbackMessageResolver = (
  key: BuiltinClassicEditorMessageKey,
  parameters?: BuiltinClassicEditorMessageParameters
) => string;

type ReportImpact = Exclude<ClassicEditorDocumentServiceIssue["impact"], "parameter-link">;

const impactMessages = {
  content: ["documentResultContent", "documentResultContentDetail"],
  media: ["documentResultMedia", "documentResultMediaDetail"],
  revision: ["documentResultRevision", "documentResultRevisionDetail"],
  review: ["documentResultReview", "documentResultReviewDetail"],
  "note-text-box": ["documentResultNoteTextBox", "documentResultNoteTextBoxDetail"],
  imprint: ["documentResultImprint", "documentResultImprintDetail"],
  feature: ["documentResultFeature", "documentResultFeatureDetail"],
  appearance: ["documentResultAppearance", "documentResultAppearanceDetail"]
} as const satisfies Record<ReportImpact, readonly BuiltinClassicEditorMessageKey[]>;

/** Words for each kind of change, in the order they are told. */
const revisionKindMessages = {
  insertion: "documentResultRevisionInsertion",
  deletion: "documentResultRevisionDeletion",
  move: "documentResultRevisionMove",
  format: "documentResultRevisionFormat",
  structure: "documentResultRevisionStructure"
} as const satisfies Record<ClassicEditorSettledRevisionKind, BuiltinClassicEditorMessageKey>;

/**
 * Projects the completed operation, grouping actual effects independently from
 * the number of technical records. The technical report lists only records with
 * a user-visible effect; routine preservation notes stay in the service log.
 *
 * @param detail - Report from the format service.
 * @param message - Product localization resolver.
 * @param downloaded - Whether the browser has dispatched the download.
 * @returns Localized outcome with the technical evidence of every effect.
 */
export function createDocumentServiceReportFeedback(
  detail: ClassicEditorDocumentServiceReportDetail,
  message: ClassicEditorFeedbackMessageResolver,
  downloaded = false
): ClassicEditorDocumentServiceFeedback {
  const effects = new Map<ReportImpact, number | undefined>();
  const links = detail.operation === "import" && classicParameterLinkNotice(detail.diagnostics, message);
  const records: readonly ClassicEditorDocumentServiceDiagnostic[] = [...detail.warnings, ...detail.diagnostics];
  const revisions = new Map<ClassicEditorSettledRevisionKind, number>();
  let noteTextBoxes = 0;
  const items = records.flatMap(record => {
    const impact = record.impact ?? inferImpact(record);
    if (impact === "none") return [];
    if (effects.get(impact) === undefined && !(links && isUnlinkedControl(record))) effects.set(impact, record.position);
    if (impact === "note-text-box") noteTextBoxes += 1;
    if (impact === "revision") {
      const kind = record.revisionKind ?? "format";
      revisions.set(kind, (revisions.get(kind) ?? 0) + 1);
    }
    const { code, message, path, severity, disposition } = record;
    return [{ code, message, path, severity, disposition }];
  });

  const issues: ClassicEditorDocumentServiceIssue[] = [];
  for (const impact of Object.keys(impactMessages) as ReportImpact[]) {
    if (impact === "review" && links) issues.push({ impact: "parameter-link", ...links });
    if (!effects.has(impact)) continue;
    const [title, description] = impactMessages[impact];
    const words = impact === "revision" ? describeRevisions(revisions, message)
      : impact === "note-text-box" ? { count: noteTextBoxes } : {};
    issues.push({ impact, title: message(title, words), description: message(description, words), position: effects.get(impact) });
  }
  const main = issues[0];
  if (main === undefined) {
    return {
      ...createDocumentServiceSuccessFeedback(detail.operation, detail.serviceId, detail.fileName, message, downloaded),
      items
    };
  }
  const serious = main.impact === "content" || main.impact === "media" || main.impact === "revision"
    || main.impact === "parameter-link" || main.impact === "review";
  return {
    operation: detail.operation,
    serviceId: detail.serviceId,
    tone: serious ? "warning" : "info",
    title: main.title,
    summary: detail.fileName,
    items,
    issues
  };
}

/**
 * @param counts - Changes of each kind.
 * @param message - Product localization resolver.
 * @returns Values of the revision messages.
 */
function describeRevisions(
  counts: ReadonlyMap<ClassicEditorSettledRevisionKind, number>,
  message: ClassicEditorFeedbackMessageResolver
): BuiltinClassicEditorMessageParameters {
  const kinds = (Object.keys(revisionKindMessages) as ClassicEditorSettledRevisionKind[])
    .filter(kind => counts.has(kind))
    .map(kind => message(revisionKindMessages[kind], { count: counts.get(kind)! }));
  return {
    count: [...counts.values()].reduce((sum, count) => sum + count, 0),
    kinds: kinds.join(message("documentResultRevisionSeparator"))
  };
}

/** @param record - Generic parser or bridge record. @returns A conservative default when its producer supplied no impact. */
function inferImpact(record: ClassicEditorDocumentServiceDiagnostic): ReportImpact | "none" {
  if (record.severity === "info") return "none";
  if (record.disposition === "rejected" || record.severity === "error" && record.disposition === "approximated") return "content";
  return "review";
}

/**
 * Builds the same quiet receipt for a clean report and a format with no report.
 * @param operation - Completed operation.
 * @param serviceId - Registered format service.
 * @param fileName - Opened or downloaded artifact.
 * @param message - Product localization resolver.
 * @param downloaded - Whether the browser has dispatched the download.
 * @returns Brief result for the status area.
 */
export function createDocumentServiceSuccessFeedback(
  operation: "import" | "export",
  serviceId: string,
  fileName: string,
  message: ClassicEditorFeedbackMessageResolver,
  downloaded = false
): ClassicEditorDocumentServiceFeedback {
  const title = operation === "import" ? "documentImportCompleted"
    : downloaded ? "documentDownloadRequested" : "documentExportCompleted";
  return {
    operation,
    serviceId,
    tone: "success",
    title: message(title),
    summary: fileName,
    issues: [],
    items: []
  };
}

const unreadableFileCodes = new Set([
  "invalid-zip-container", "invalid-main-document-part", "unsupported-compound-file-container",
  "unsupported-container", "invalid-cfb", "not-word-document", "invalid-fib"
]);

/** Opening-password failures, told apart from damaged files and wrong passwords. */
const encryptionDescriptions: Readonly<Record<string, BuiltinClassicEditorMessageKey>> = {
  "encrypted-document": "documentImportProtected",
  "unsupported-encryption": "documentImportUnsupportedEncryption",
  "invalid-encryption": "documentImportDamagedEncryption",
  "limit-exceeded": "documentImportEncryptionTooLarge",
  "password-required": "documentImportPasswordRequired"
};

/**
 * Translates a failed operation into an explanation and a recovery action.
 *
 * @param detail - Failure from the file operation.
 * @param message - Product localization resolver.
 * @param fallbackSummary - Format label before a concrete file was selected.
 * @returns Persistent localizable failure with technical evidence for support.
 */
export function createDocumentServiceErrorFeedback(
  detail: ClassicEditorDocumentServiceErrorDetail,
  message: ClassicEditorFeedbackMessageResolver,
  fallbackSummary: string
): ClassicEditorDocumentServiceFeedback {
  const { operation, service } = detail.contribution;
  const code = resolveDocumentServiceErrorCode(detail.error);
  const description = operation === "export" ? "documentExportTryAgain"
    : unreadableFileCodes.has(code) ? "documentImportUnreadable"
    : encryptionDescriptions[code] ?? "documentImportTryAgain";
  return {
    operation,
    serviceId: service,
    tone: "error",
    title: message(operation === "export" ? "documentExportFailed" : "documentOpenFailed"),
    summary: detail.fileName ?? fallbackSummary,
    description: message(description),
    items: [{ code, message: detail.error.message || String(detail.error) }],
    issues: [],
    recovery: detail.contribution
  };
}

/** @param error - Normalized service failure. @returns Its stable technical identity. */
function resolveDocumentServiceErrorCode(error: Error): string {
  const code = (error as Error & { readonly code?: unknown }).code;
  return typeof code === "string" && code.trim() !== "" ? code : error.name || "Error";
}
