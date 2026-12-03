import type { Static } from "typebox";
import type { workbookReadSchema } from "../query-schema";

/** Validated workbook read envelope exposed by the document SDK. */
type WorkbookReadInput = Static<typeof workbookReadSchema>;

/** Directory and item-list reads evaluated against one workbook view. */
export type WorkbookDirectoryRead = Omit<WorkbookReadInput, "range" | "selection" | "query">;

/** Range queries that are computed in the current invocation without awaiting authority. */
export type WorkbookImmediateQuery = Exclude<NonNullable<WorkbookReadInput["query"]>,
  { op: "evaluateEdit" | "traceFormula" | "previewTableAssembly" }>;
