import type { WorkbookRange, WorkbookSession } from "@quirekit/workbook";
import type { DocumentRequestState } from "../document-sdk/requests/types";
import type { QuireDocumentSdk } from "../document-sdk/types";
import type { QuireAiWorkbookTask, WorkbookSplitTaskPreview } from "./tasks/types";

/** Engine-neutral workbook behavior needed by the central AI tools. */
export type QuireAiWorkbookPort = Pick<WorkbookSession, "id" | "revision" | "isOpen" | "isEditable" | "commands"
  | "directory" | "sheetName" | "readRange" | "slice" | "aggregate" | "prepare" | "commit" | "cancel" | "onClose">
  & Partial<Pick<WorkbookSession, "dateSystem" | "readCell" | "isCellHidden" | "calculationPending" | "worksheets" | "mergedRanges" | "dataValidations" | "checkboxRanges" | "previewDataCleanup" | "conditionalFormats"
    | "duplicateFrequencies" | "previewTableAssembly" | "evaluateTableAssembly" | "worksheetOutline" | "commentThreads" | "inspectCandidate" | "beginStagedEdit" | "traceFormula">>;

/** Trusted options for a workbook AI SDK used by a product or an external agent. */
export interface QuireAiWorkbookSdkOptions {
  /** Explicitly bounded fill, split, formula or analysis workflow, independent of ordinary assistant access. */
  readonly task?: QuireAiWorkbookTask | undefined;
  /** Stage edit calls until the owning host finishes or releases the captured request. */
  readonly stageEdits?: boolean | undefined;
  /** @returns Current rectangular selection, captured before each request. */
  readonly selection?: (() => WorkbookRange | null) | undefined;
  /** @returns Active worksheet identity, captured even on a dashboard with no cell selection. */
  readonly activeWorksheetId?: (() => string | null) | undefined;
  /** @returns Whether this session may disclose its workbook and accept AI edits. */
  readonly authorizeRead?: (() => boolean) | undefined;
  /** @returns Whether ordinary mutations should wait for a user decision. */
  readonly authorizationMode?: (() => "full-access" | "request-approval") | undefined;
}

/** Document SDK with instructions for the workbook toolset. */
export interface QuireAiWorkbookSdk extends QuireDocumentSdk {
  /** @returns Workbook tool instructions for the host's model responder. */
  instructions(): string;
}

/** Immutable target capture, and references issued for this request only. */
export interface WorkbookAiRequest extends DocumentRequestState {
  /** Model queries and writes use the same content revision. */
  readonly revision: number;
  /** Two-dimensional selection captured at request start. */
  readonly range: WorkbookRange | null;
  /** Active worksheet captured along with the selection. */
  readonly activeWorksheetId: string | null;
  /** References resolved only in this one request. */
  readonly ranges: Map<string, WorkbookRange>;
  /** Last split preview from this request and revision. */
  splitPreview?: WorkbookSplitTaskPreview | undefined;
}

/** Region passed by the model within the active request. */
export type WorkbookAiTarget = { readonly ref: string } | { readonly sheetId: string; readonly range: string };
