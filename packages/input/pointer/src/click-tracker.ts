import type { QuirePointerClickEvent, QuirePointerClickState, QuirePointerClickTracker, QuirePointerClickTrackerOptions } from "./types";

const defaultPointerClickIntervalMs = 500;
const defaultPointerClickDistancePx = 6;

/** Default document-independent pointer click tracker implementation. */
class DefaultPointerClickTracker implements QuirePointerClickTracker {
  private readonly intervalMs: number;
  private readonly distancePx: number;
  private clickState: QuirePointerClickState | null = null;

  /**
   * Creates a document-independent pointer click tracker.
   *
   * @param options - Optional timing and distance thresholds.
   */
  constructor(options: QuirePointerClickTrackerOptions = {}) {
    this.intervalMs = options.intervalMs ?? defaultPointerClickIntervalMs;
    this.distancePx = options.distancePx ?? defaultPointerClickDistancePx;
  }

  /**
   * Resolves a stable click count for a browser pointer click event.
   *
   * @param event - Pointer event shape containing client coordinates and timing.
   * @returns Normalized click count for the active click series.
   */
  resolveClickCount(event: QuirePointerClickEvent): number {
    if ((event.detail ?? 0) > 1) {
      return this.setClickState(event, event.detail ?? 1);
    }

    if (!this.clickState || !this.isContinuousClick(event)) {
      return this.setClickState(event, 1);
    }

    return this.setClickState(event, Math.min(this.clickState.count + 1, 3));
  }

  /**
   * Reads the latest click series metadata.
   *
   * @returns Current click series state, or null before the first click.
   */
  snapshot(): QuirePointerClickState | null {
    return this.clickState;
  }

  /** Clears the current click series state. */
  reset(): void {
    this.clickState = null;
  }

  /**
   * Checks whether a pointer event continues the current click series.
   *
   * @param event - Pointer event shape containing client coordinates and timing.
   * @returns Whether the event belongs to the current click series.
   */
  private isContinuousClick(event: QuirePointerClickEvent): boolean {
    if (!this.clickState) {
      return false;
    }

    return (
      event.timeStamp - this.clickState.timeStamp <= this.intervalMs &&
      Math.hypot(event.clientX - this.clickState.clientPoint.clientX, event.clientY - this.clickState.clientPoint.clientY) <= this.distancePx
    );
  }

  /**
   * Stores click series state and returns the assigned count.
   *
   * @param event - Pointer event shape containing client coordinates and timing.
   * @param count - Normalized click count to store.
   * @returns Stored click count.
   */
  private setClickState(event: QuirePointerClickEvent, count: number): number {
    this.clickState = {
      timeStamp: event.timeStamp,
      clientPoint: { clientX: event.clientX, clientY: event.clientY },
      count
    };

    return count;
  }
}

/**
 * Creates a pointer click tracker for double-click and triple-click selection.
 *
 * @param options - Optional timing and distance thresholds.
 * @returns Stateful pointer click tracker.
 */
export function createQuirePointerClickTracker(
  options?: QuirePointerClickTrackerOptions
): QuirePointerClickTracker {
  return new DefaultPointerClickTracker(options);
}
