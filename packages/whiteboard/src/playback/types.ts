import type { DiagramElement } from "../diagram/types";

/** One current-page playback. Positions use elapsed milliseconds, independent of wall time. */
export interface WhiteboardPlayback {
  /** Length after compressing idle gaps. Zero means the page has no timed strokes. */
  readonly durationMs: number;
  /** Time at which another stroke can be appended, before compressing gaps. */
  readonly nextStartMs: number;
  /**
   * @param elapsedMs - Position in the preview.
   * @returns A read-only projection in original layer order. Never commit a preview frame.
   */
  frame(elapsedMs: number): readonly DiagramElement[];
}

/** A validated stroke, pointing to the original sample arrays. */
export interface StrokeTime {
  /** Original start time on this page. */
  readonly start: number;
  /** Time since contact for each retained point. */
  readonly offsets: readonly number[];
  /** Frame time once long pauses have been shortened. */
  at: number;
}
