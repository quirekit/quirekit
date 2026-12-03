import type { Univer } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";
import type { mountGridDrawings } from "../presentation/drawing/mount";
import type { WorkbookGridOptions } from "../types";

/** Lifetime of the one native canvas mounted for the current workbook projection. */
export interface GridMountState {
  /** Whether the native renderer has registered its controllers. */
  ready: boolean;
  /** Whether disposal of this mount has started. */
  destroyed: boolean;
  /** Whether the grid is replaying a canonical workbook or selection update. */
  replaying: boolean;
  /** Drawing controls installed after the worksheet canvas and input listeners. */
  drawings?: ReturnType<typeof mountGridDrawings>;
}

/** Shared native surfaces and their lifetime within one mounted grid. */
export interface GridMountContext {
  /** Native engine that owns projection services and teardown. */
  readonly univer: Univer;
  /** Browser facade for selection, viewport, and formatting. */
  readonly univerAPI: FUniver;
  /** Native surface, which can be a child of the workbench slot. */
  readonly surface: HTMLElement;
  /** Authored workbook and host interaction hooks. */
  readonly options: WorkbookGridOptions;
  /** Mount lifetime used by the input and viewport callbacks. */
  readonly state: GridMountState;
  /** @param run - Native projection work. @returns Its result outside the editor command path. */
  replay<Result>(run: () => Result): Result;
}
