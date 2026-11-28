/** Per-connection presence rate limit (R15): at most `perSecond` carets in any one-second window. */
export class PresenceLimit {
  private readonly windows = new WeakMap<object, { start: number; count: number }>();

  /** @param now - Clock in milliseconds. @param perSecond - Carets a second; default 20. */
  constructor(private readonly now: () => number, private readonly perSecond = 20) {}

  /** @param peer - Connection. @returns Whether its caret is forwarded; extra carets are dropped. */
  admit(peer: object): boolean {
    const now = this.now();
    const window = this.windows.get(peer);
    if (window === undefined || now - window.start >= 1_000) { this.windows.set(peer, { start: now, count: 1 }); return true; }
    window.count++;
    return window.count <= this.perSecond;
  }

  /** @param peer - Connection that closed. */
  forget(peer: object): void { this.windows.delete(peer); }
}
