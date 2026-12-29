import { BACKGROUND_CONTEXT } from "@earendil-works/pi-agent-core/harness/context";
import type { QuireAiPiCompaction } from "../../types";
import type { PiSessionState } from "../types";
import { readKept } from "./kept";
import { projectedTokens } from "./pressure";

/**
 * Reports the compactions of one operation. A compaction is announced when its model request starts: checks that find
 * nothing to compact, and local removal of repeated reads, change nothing people need to know about.
 * @param state - Conversation being compacted.
 * @param runId - Operation whose compactions are reported.
 * @param fixed - Cost of the instruction and tools, read only after a compaction.
 * @param report - Receives each change, always with the identity it was announced under.
 * @returns Settlement of the last report, and listener cleanup.
 */
export function observeCompaction(state: Pick<PiSessionState, "harness" | "lane">, runId: string, fixed: () => number,
  report: (compaction: QuireAiPiCompaction) => void) {
  let current: QuireAiPiCompaction | undefined;
  let before = 0;
  let sequence = 0;
  let settling: Promise<void> = Promise.resolve();
  /** @param patch - What changed. @param from - Announced compaction. */
  const publish = (patch: Partial<QuireAiPiCompaction>, from: QuireAiPiCompaction): void => { report(Object.freeze({ ...from, ...patch })); };
  const stops = [
    state.harness.hooks.on("before_compaction", event => {
      if (event.runId === runId) before = event.preparation.tokensBefore;
      return undefined;
    }),
    state.harness.hooks.on("before_request", event => {
      if (event.runId !== runId || event.step !== "compaction" || current) return undefined;
      current = { id: `${runId}:compaction:${++sequence}`, status: "running", startedAt: Date.now(), before };
      publish({}, current);
      return undefined;
    }),
    state.harness.events.on("compaction_end", event => {
      if (event.runId !== runId || !current) return;
      const announced = current;
      current = undefined;
      const { endedAt } = event;
      if (event.status !== "completed") {
        publish({ status: event.status === "failed" ? "failed" : "stopped", endedAt }, announced);
        return;
      }
      settling = settling.then(async () => {
        const entry = await state.lane.findEntry({ type: "compaction" }, BACKGROUND_CONTEXT);
        publish({ status: "completed", endedAt, ...(entry?.type === "compaction" ? {
          ...readKept(entry.summary), after: fixed() + projectedTokens(entry.summary, entry.retainedTail)
        } : {}) }, announced);
      }).catch(() => { publish({ status: "completed", endedAt }, announced); });
    })
  ];
  return {
    /** @returns Delivery of every report, before the operation is presented as settled. */
    settled: () => settling,
    /** Stop reporting before the conversation is used again. */
    dispose(): void { for (const stop of stops) stop(); }
  };
}
