import type { WorkbookGridSelection } from "../types";

/** A worksheet context menu opened over a grid target. */
export interface WorkbookGridContextRequest {
  /** Worksheet target after native hit testing. */
  readonly selection: WorkbookGridSelection;
  /** Horizontal browser viewport coordinate in CSS pixels. */
  readonly x: number;
  /** Vertical browser viewport coordinate in CSS pixels. */
  readonly y: number;
  /** The target heading's displayed size, in native workbook units. */
  readonly axisSize?: number | undefined;
}

/** A native sheet hit captured within the pointer gesture. */
export type WorkbookGridContextHit =
  | { readonly kind: "cell"; readonly sheetId: string; readonly row: number; readonly column: number }
  | { readonly kind: "row"; readonly sheetId: string; readonly row: number }
  | { readonly kind: "column"; readonly sheetId: string; readonly column: number };

/** Pointer gesture before upstream native selection handlers run. */
export interface WorkbookGridContextGesture {
  /** Previous selection under the same pointer event. */
  readonly previous: WorkbookGridSelection;
  /** Browser x position used to pair the gesture with contextmenu. */
  readonly x: number;
  /** Browser y position used to pair the gesture with contextmenu. */
  readonly y: number;
  /** Native hit received during the pointer event. */
  hit?: WorkbookGridContextHit | undefined;
}
