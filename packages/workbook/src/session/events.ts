/**
 * Creates a lifecycle feed whose consumers cannot fail a committed operation.
 * @returns Subscription, notification, and cleanup for an isolated session.
 */
export function createWorkbookEvents<Event>() {
  const listeners = new Set<(event: Event) => void>();
  return {
    /**
     * @param listener - Observer.
     * @returns Idempotent unsubscribe function.
     */
    subscribe(listener: (event: Event) => void): () => void {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    /** @param event - Published session fact. */
    emit(event: Event): void {
      for (const listener of [...listeners]) {
        try { listener(event); } catch { /* An observer does not own the session. */ }
      }
    },
    /** Drops every subscription. */
    clear(): void { listeners.clear(); }
  };
}
