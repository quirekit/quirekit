import { useEffect, useRef, useState } from "react";

/**
 * Prevent double submission and invalidate work when a host replaces its mapped target.
 * @param identity - Stable source or edit request.
 * @returns Guarded task runner, activity and error feedback.
 */
export function useEditorTask(identity: unknown) {
  const pending = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setBusy(false);
    setError("");
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, [identity]);
  /** @param task - Callers check the lifetime before each irreversible publish. */
  async function run(task: (signal: AbortSignal) => unknown): Promise<void> {
    if (pending.current) return;
    const job = new AbortController();
    pending.current = job;
    setBusy(true);
    setError("");
    try { await task(job.signal); }
    catch (reason) {
      if (!job.signal.aborted) setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      if (pending.current === job) {
        pending.current = null;
        setBusy(false);
      }
    }
  }
  return { busy, error, run, clearError: () => setError("") };
}
