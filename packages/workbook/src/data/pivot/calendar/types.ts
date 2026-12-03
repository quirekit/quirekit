import type { WorkbookAddress } from "../../../model/types";

/** Calendar levels ordered from the outermost period to the finest supported period. */
export type WorkbookPivotDateUnit = "years" | "quarters" | "months" | "days" | "hours" | "minutes" | "seconds";

/** Calendar and clock formats effective at the source records' revision. */
export interface WorkbookPivotDateReader {
  /** Calendar epoch for all numeric dates in this workbook. */
  readonly dateSystem: "1900" | "1904";
  /** @param address - Source cell. @returns Its effective Excel number format. */
  numberFormat(address: WorkbookAddress): string | undefined;
}

/** Original display labels for one native date level. */
export interface WorkbookPivotDateLabels {
  /** Calendar level using these labels. */
  readonly unit: WorkbookPivotDateUnit;
  /** Native field caption. */
  readonly name: string;
  /** Ordered labels covering the lower boundary, periods, and upper boundary. */
  readonly items: readonly (string | number)[];
  /** Native display order as indexes into the original calendar members. */
  readonly order?: readonly number[] | undefined;
}

/** Calendar or clock grouping settings owned by one source field on an axis. */
export interface WorkbookPivotDateGroup {
  /** Zero-based source column, independent of the generated field indexes. */
  readonly field: number;
  /** Included calendar levels. */
  readonly units: readonly WorkbookPivotDateUnit[];
  /** Inclusive lower date, local ISO timestamp or HH:mm:ss clock time. Omit to follow the source. */
  readonly start?: string | undefined;
  /** Inclusive upper date, local ISO timestamp or HH:mm:ss clock time. A date includes the whole day. */
  readonly end?: string | undefined;
  /** Fixed days per bucket when days is the only level. Omit for individual calendar days. */
  readonly daysPerGroup?: number | undefined;
  /** Original labels and bounds from a supported native cache. */
  readonly labels?: WorkbookPivotSavedDateLabels | undefined;
}

/** Native labels tied to the bounds of the source cache at import. */
export interface WorkbookPivotSavedDateLabels {
  /** Resolved first calendar day or earliest clock time. */
  readonly start: string;
  /** Resolved final calendar day or latest clock time. */
  readonly end: string;
  /** Localized captions and member labels by level. */
  readonly fields: readonly WorkbookPivotDateLabels[];
}

/** One materialized date field used by the axis plan and native cache. */
export interface WorkbookPivotResolvedDateField extends WorkbookPivotDateLabels {
  /** Field index in the expanded axis space. */
  readonly field: number;
  /** Referenced column in the original source. */
  readonly sourceField: number;
  /** Whether this level resolves times within a single day. */
  readonly clock?: true | undefined;
  /** First included date, instant or clock serial. */
  readonly start: number;
  /** Last included date or instant in the source workbook epoch. */
  readonly end: number;
  /** Exact lower bound to write in the native cache, when a time was supplied. */
  readonly startTimestamp?: string | undefined;
  /** Exact upper bound to write in the native cache, when a time was supplied. */
  readonly endTimestamp?: string | undefined;
  /** Fixed multi-day interval for a standalone day group. */
  readonly daysPerGroup?: number | undefined;
  /** Whether the lower bound follows the source. */
  readonly autoStart: boolean;
  /** Whether the upper bound follows the source. */
  readonly autoEnd: boolean;
}
