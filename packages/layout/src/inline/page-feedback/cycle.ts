import { resolveQuireCyclingPagePlacements } from "./pin";
import type { QuirePageFeedbackCycle, QuirePagePlacementRecord, QuirePagePlacementRecords } from "./types";

/**
 * Tracks page feedback passes until wrap and object placement agree.
 *
 * Objects found swinging are pinned and the tracking restarts from the pinned
 * state; once a repeated state has nothing new to pin, the passes of that
 * repeat are returned so the caller can settle on a state safe for all of them.
 *
 * @returns Cycle tracker for one convergence run.
 */
export function createQuirePageFeedbackCycle<TFeedback>(): QuirePageFeedbackCycle<TFeedback> {
  const seen = new Map<string, number>(), history: QuirePagePlacementRecords[] = [], feedbacks: TFeedback[] = [];
  let pins: Map<string, QuirePagePlacementRecord> | undefined;
  return {
    get pins() { return pins; },
    observe(signature, placements, feedback) {
      history.push(placements); feedbacks.push(feedback);
      const swinging = [...resolveQuireCyclingPagePlacements(history, seen.get(signature))].filter(([id]) => !pins?.has(id));
      if (swinging.length) {
        pins = new Map([...pins ?? [], ...swinging]);
        seen.clear(); history.length = feedbacks.length = 0;
        return undefined;
      }
      const start = seen.get(signature);
      if (start !== undefined) return feedbacks.slice(start);
      seen.set(signature, history.length - 1);
      return undefined;
    }
  };
}
