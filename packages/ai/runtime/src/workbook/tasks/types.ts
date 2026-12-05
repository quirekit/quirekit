import type { WorkbookChart, WorkbookChartData, WorkbookRange, WorkbookTextSplitOptions } from "@quirekit/workbook";

/** Latest validated split in a captured request, ready to stage without reauthoring the rows. */
export interface WorkbookSplitTaskPreview {
  /** Opaque reference returned by the read tool. */
  readonly ref: string;
  /** Native arguments with the destination bound by the host. */
  readonly options: WorkbookTextSplitOptions;
}

/** A worksheet region explicitly accepted before sending a scoped AI request. */
interface WorkbookTaskSource {
  /** Authorized reference or analysis cells. */
  readonly source: WorkbookRange;
  /** Revision the user could see when choosing the range. */
  readonly revision: number;
}

/** Host-owned data workflow. Model calls cannot change its permissions or coordinates. */
export type QuireAiWorkbookTask = WorkbookTaskSource & (
  | {
      readonly kind: "analysis";
      /** Allows reviewed native charts based on this selection. */
      readonly allowChartCreation?: boolean | undefined;
      /** Allows reviewed summary worksheets linked to this selection. */
      readonly allowReportCreation?: boolean | undefined;
      /** Allows reviewed forecast worksheets and the charts bound to their results. */
      readonly allowForecastCreation?: boolean | undefined;
    }
  | { readonly kind: "fill"; readonly destination: WorkbookRange }
  | { readonly kind: "split"; readonly destination: WorkbookRange }
  | { readonly kind: "formula"; readonly destination: WorkbookRange }
  | { readonly kind: "wrap" }
);

/** Chart and its actual data at the revision presented for approval. */
export interface QuireAiWorkbookChartReviewSource {
  /** Media kind understood by workbook hosts. */
  readonly kind: "workbook-chart";
  /** Workbook that provided the chart and its data. */
  readonly workbookId: string;
  /** Source revision observed before the proposal was published. */
  readonly revision: number;
  /** Native chart definition to publish. */
  readonly chart: WorkbookChart;
  /** Detached values and categories used in the approval image. */
  readonly data: WorkbookChartData;
}
