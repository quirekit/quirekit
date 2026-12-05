import type { Static } from "typebox";
import type { WorkbookAddress, WorkbookCellResult } from "../../model/types";
import type { workbookDashboardComponentDraftSchema, workbookDashboardSettingsSchema } from "./schema";

/** Style and title settings for a dashboard worksheet. */
export type WorkbookDashboardSettings = Static<typeof workbookDashboardSettingsSchema>;

/** Stable workbook identifier of an installed dashboard background. */
export type WorkbookDashboardBackgroundImage = NonNullable<WorkbookDashboardSettings["backgroundImage"]>;

/** Component configuration before assigning its identifier. */
export type WorkbookDashboardComponentDraft = Static<typeof workbookDashboardComponentDraftSchema>;

/** Tile with a stable identity for editing, layout and undo. */
export type WorkbookDashboardComponent = WorkbookDashboardComponentDraft & { readonly id: string };

/** Data-carrying tile in a dashboard. */
export type WorkbookDashboardDataComponent = Extract<WorkbookDashboardComponent, { kind: "chart" | "metric" }>;

/** One bound range and its reading orientation. */
export type WorkbookDashboardSource = NonNullable<WorkbookDashboardDataComponent["source"]>;

/** Count records or aggregate one column or row across those records. */
export type WorkbookDashboardMeasure = Extract<WorkbookDashboardComponentDraft, { kind: "metric" }>["measure"];

/** Workbook-owned layout and settings, in display order. */
export interface WorkbookDashboard extends WorkbookDashboardSettings {
  /** Components packed left-to-right in responsive grid rows. */
  readonly components: readonly WorkbookDashboardComponent[];
}

/** Position-independent edits applied to one dashboard. */
export type WorkbookDashboardEdit =
  | { readonly kind: "settings"; readonly value: WorkbookDashboardSettings }
  | { readonly kind: "put"; readonly id?: string | undefined; readonly value: WorkbookDashboardComponentDraft }
  | { readonly kind: "move"; readonly id: string; readonly position: number }
  | { readonly kind: "delete"; readonly id: string };

/** Committed range values and visibility from the same revision. */
export interface WorkbookDashboardReader {
  /** @param address - A source cell. @returns Canonical calculated or literal result. */
  read(address: WorkbookAddress): { readonly result: WorkbookCellResult };
  /** @param address - One source cell. @returns Whether its row or column is currently hidden. */
  hidden?(address: WorkbookAddress): boolean;
}

/** Scalar shared by grouping and metric computations. */
export type WorkbookDashboardValue = string | number | boolean | null;

/** One plot vector projected from a revision. */
export interface WorkbookDashboardSeries {
  /** Displayed series name. */
  readonly name: string;
  /** Values in the same order as categories. */
  readonly values: readonly (number | null)[];
  /** Optional shape and axis in a combination chart. */
  readonly plot?: WorkbookDashboardMeasure["plot"];
}

/** Rendered card contents independent of browser geometry. */
export type WorkbookDashboardContent =
  | { readonly kind: "metric"; readonly value: number | null }
  | { readonly kind: "chart"; readonly categories: readonly string[]; readonly series: readonly WorkbookDashboardSeries[] }
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "unavailable"; readonly reason: "missing-source" | "unreadable" | "point-limit" | "invalid-result" };

/** Projection of one configured component. */
export interface WorkbookDashboardCard {
  /** Settings and identity of the tile. */
  readonly component: WorkbookDashboardComponent;
  /** Data computed from the caller's revision. */
  readonly data: WorkbookDashboardContent;
}
