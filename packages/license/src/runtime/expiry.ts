const maxTimerDelay = 2_147_483_647;

/**
 * Wakes existing license observers at a verified deadline. Foregrounding also checks the clock
 * because suspended browser tabs can delay their pending timers.
 * @param expiresAt - First unlicensed instant in epoch milliseconds.
 * @param onExpire - Called once at or after the deadline.
 * @returns Cancels the timer and its visibility listener.
 */
export function watchLicenseExpiry(expiresAt: number, onExpire: () => void): () => void {
  const ownerDocument = globalThis.document;
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** Schedules the next wakeup within the timer API's supported range. */
  function schedule(): void {
    timer = setTimeout(wake, Math.max(0, Math.min(expiresAt - Date.now(), maxTimerDelay)));
    // Headless processes may subscribe without needing to stay alive for the deadline.
    const handle: unknown = timer;
    if (handle && typeof handle === "object" && "unref" in handle && typeof handle.unref === "function") handle.unref();
  }

  /** Stops observing this deadline. */
  function stop(): void {
    clearTimeout(timer);
    ownerDocument?.removeEventListener("visibilitychange", wake);
  }

  /** Applies the host clock after a timer wakeup or a visibility change. */
  function wake(): void {
    clearTimeout(timer);
    if (Date.now() < expiresAt) {
      schedule();
      return;
    }
    stop();
    onExpire();
  }

  ownerDocument?.addEventListener("visibilitychange", wake);
  schedule();
  return stop;
}
