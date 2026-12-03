import type { WorkbookPivotAxisFieldRef } from "../hierarchy/types";

/** A literal stored with an independent display switch. */
export interface WorkbookPivotResultCaption {
  /** Whether this text replaces the corresponding class of results. */
  readonly enabled: boolean;
  /** Authored replacement. Empty text displays a blank cell. */
  readonly text: string;
}

/** Optional reporting choices independent of the field layout and the source cache. */
export interface WorkbookPivotReportPresentation {
  /** Add blank rows after parent groups, or after the specified stable row fields. Defaults to false. */
  readonly blankRows?: boolean | readonly WorkbookPivotAxisFieldRef[] | undefined;
  /** Replacement for empty results. Defaults to enabled with empty text. */
  readonly empty?: WorkbookPivotResultCaption | undefined;
  /** Replacement for error results. Defaults to disabled with empty text. */
  readonly error?: WorkbookPivotResultCaption | undefined;
}
