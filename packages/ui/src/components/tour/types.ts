import type { QuireKitPopoverPlacement } from "../popover";

/** One stop of a tour. */
export interface QuireKitTourStep {
  /** Unique id, also the value of the `step` model. */
  readonly id: string;
  /** What to do here, in a few words. */
  readonly title: string;
  /** Short explanation below the title. */
  readonly description?: string | undefined;
  /** Finds the element left uncovered. The step waits for it when it is not on the page yet. */
  readonly target: () => HTMLElement | null;
  /**
   * Finds the control the reader has to use. The tour moves on once it is clicked, and the next button clicks it
   * for the reader. Omit it for a step that only explains.
   */
  readonly action?: (() => HTMLElement | null) | undefined;
  /** Milliseconds to wait before covering the page, so the result of the previous step can be seen. */
  readonly delay?: number | undefined;
  /** Preferred side of the explanation; it moves to a side with room, or over a target that fills the window. */
  readonly placement?: QuireKitPopoverPlacement | undefined;
}

/** Why a tour ended: every step done, left early, or a target that never appeared. */
export type QuireKitTourFinish = "completed" | "skipped" | "missing";

/** Tour contract shared by both frameworks. */
export interface QuireKitTourProps {
  /** Steps in reading order. */
  readonly steps: readonly QuireKitTourStep[];
  /** Current step id; null while the tour is closed. */
  readonly step?: string | null | undefined;
}

/** How one step is drawn around its target. */
export interface QuireKitTourLayout {
  /** Corner radius of the uncovered area. */
  readonly radius: number;
  /** The target fills the window, so the explanation sits over its lower corner. */
  readonly inside: boolean;
}

/** Notifications from the page while one step is shown. */
export interface QuireKitTourWatch {
  /** The space around the target was measured. */
  readonly layout: (layout: QuireKitTourLayout) => void;
  /** The reader used the requested control. */
  readonly advance: () => void;
  /** The uncovered element left the page before that. */
  readonly lost: () => void;
}
