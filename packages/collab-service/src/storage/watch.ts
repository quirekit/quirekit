import { OwnerMonitor } from "../ownership/monitor";
import type { HeadWatchOptions, WatchedHead } from "./types";

/**
 * Reconciles notifications against a durable monotonic watermark with finite fallback polling.
 * @param options - Authorized repository reader, observer and bounded lifecycle.
 * @returns Disposal after the first complete durable read, without creating a document replica.
 */
export async function watchDurableHead<H extends WatchedHead>(options: HeadWatchOptions<H>): Promise<() => void> {
  let previous: H | null = null;
  const monitor = new OwnerMonitor({ term: 1, intervalMs: options.intervalMs ?? 5000, timeoutMs: options.timeoutMs ?? 2000,
    ...(options.subscribe ? { subscribe: options.subscribe } : {}),
    /** @param signal - Owned finite metadata lifetime. @returns Stable probe identity only after validating this document's actual durable clock. */
    async readTerm(signal) {
      const head = await options.readHead(signal);
      if (signal.aborted || head.documentId !== options.documentId || head.schemaId !== options.schemaId
        || !Number.isSafeInteger(head.revision) || head.revision < 0 || !Number.isSafeInteger(head.term) || head.term < 1
        || (previous && (head.revision < previous.revision || head.term < previous.term))
        || (options.valid && !options.valid(head, previous))) throw new Error("Invalid durable watermark");
      if (!previous || previous.revision !== head.revision) {
        const owned = { ...head }, before = previous; previous = owned;
        options.onChange({ ...owned }, before ? { ...before } : null);
      }
      return 1;
    }
  }, 1, options.onFailure);
  try { await monitor.start(); return () => monitor.stop(); }
  catch (error) { monitor.stop(); throw error; }
}
