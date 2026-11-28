/** DOM-like point reported by browser pointer events. */
export interface QuireClientPoint {
  /** Horizontal client coordinate reported by the browser event. */
  readonly clientX: number;
  /** Vertical client coordinate reported by the browser event. */
  readonly clientY: number;
}

/** Browser click event shape consumed by the shared click tracker. */
export interface QuirePointerClickEvent extends QuireClientPoint {
  /** Browser event timestamp for the click-producing pointer event. */
  readonly timeStamp: number;
  /** Browser-provided click count when available. */
  readonly detail?: number | undefined;
}

/** Options used to create a pointer click tracker. */
export interface QuirePointerClickTrackerOptions {
  /** Maximum interval between clicks that should be considered one click series. */
  readonly intervalMs?: number | undefined;
  /** Maximum pointer movement between clicks in the same click series. */
  readonly distancePx?: number | undefined;
}

/** Recent pointer click metadata used to normalize browser multi-click behavior. */
export interface QuirePointerClickState {
  /** Browser event timestamp for the last pointer down. */
  readonly timeStamp: number;
  /** Client point where the last click started. */
  readonly clientPoint: QuireClientPoint;
  /** Normalized click count for the current click series. */
  readonly count: number;
}

/** Stateful tracker that normalizes browser multi-click behavior. */
export interface QuirePointerClickTracker {
  /**
   * Resolves a stable click count for a browser pointer click event.
   *
   * @param event - Pointer event shape containing client coordinates and timing.
   * @returns Normalized click count for the active click series.
   */
  resolveClickCount(event: QuirePointerClickEvent): number;
  /**
   * Reads the latest click series metadata.
   *
   * @returns Current click series state, or null before the first click.
   */
  snapshot(): QuirePointerClickState | null;
  /**
   * Clears the current click series state.
   */
  reset(): void;
}
