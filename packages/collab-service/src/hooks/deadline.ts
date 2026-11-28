/**
 * Bounds service-owned work even if a host hook ignores cancellation; the host still owns its external I/O cleanup.
 * @param work - Explicit host authentication/permission result.
 * @param signal - Owning lifetime cancellation.
 * @param timeoutMs - Hook deadline.
 * @param cancelled - Failure message when the lifetime ends first.
 * @returns Settled hook result or a bounded cancellation failure.
 */
export function awaitHook<T>(work: T | Promise<T>, signal: AbortSignal, timeoutMs: number, cancelled = "Hook cancelled"): Promise<T> {
  if (signal.aborted) return Promise.reject(new Error(cancelled));
  return new Promise((resolve, reject) => {
    /** Removes hook-owned resources on every terminal path. */
    const cleanup = (): void => { clearTimeout(timer); signal.removeEventListener("abort", abort); };
    /** Rejects the internal waiter; external I/O receives the same host signal. */
    const abort = (): void => { cleanup(); reject(new Error(cancelled)); };
    const timer = setTimeout(() => { cleanup(); reject(new Error("Host hook timeout")); }, timeoutMs);
    signal.addEventListener("abort", abort, { once: true });
    Promise.resolve(work).then(value => { cleanup(); resolve(value); }, error => { cleanup(); reject(error); });
  });
}
