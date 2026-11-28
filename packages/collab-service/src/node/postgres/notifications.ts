import { awaitHook } from "../../hooks/deadline";
import type { PostgresNotificationClient, PostgresNotificationOptions, PostgresNotificationPool, PostgresWakeKind } from "./types";

/** One bounded dedicated LISTEN stream; listeners use durable watermarks to recover every missed wake. */
export class PostgresNotifications {
  private readonly listeners = new Map<string, Set<(kind: PostgresWakeKind) => void>>();
  private readonly channel: string;
  private readonly timeout: number;
  private readonly retry: number;
  private readonly limit: number;
  private client: PostgresNotificationClient | undefined;
  private lifetime: AbortController | undefined;
  private opening: Promise<void> | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private detach: (() => void) | undefined;
  private stopped = false;
  private generation = 0;
  private listening = false;

  /** @param pool - Host-owned exclusive notification connection pool. @param channel - The namespace's NOTIFY channel. @param options - Finite reconnect/subscription policy. */
  constructor(private readonly pool: PostgresNotificationPool, channel: string, options: PostgresNotificationOptions = {}) {
    this.channel = channel;
    this.timeout = options.connectTimeoutMs ?? 5000; this.retry = options.reconnectMs ?? 1000; this.limit = options.maxDocuments ?? 1000;
    if ([this.timeout, this.retry, this.limit].some(value => !Number.isSafeInteger(value) || value < 1 || value > 2147483647)) throw new Error("Invalid notification limits");
  }

  /** @returns Small connection/subscription facts without document content. */
  get metrics() { return { connected: this.listening, documents: this.listeners.size }; }

  /** @param documentId - Already authorized namespace. @param listener - Durable-check wake observer. @returns Complete observer disposal. */
  watch(documentId: string, listener: (kind: PostgresWakeKind) => void): () => void {
    if (this.stopped || !documentId.trim() || documentId.length > 200) throw new Error("Invalid notification subscription");
    let group = this.listeners.get(documentId);
    if (!group) { if (this.listeners.size >= this.limit) throw new Error("Notification document limit reached"); group = new Set(); this.listeners.set(documentId, group); }
    group.add(listener); void this.start().catch(() => undefined);
    return () => { group.delete(listener); if (!group.size && this.listeners.get(documentId) === group) this.listeners.delete(documentId); };
  }

  /** @returns Completion of one bounded LISTEN attempt; dropped streams independently retry while subscribed. */
  start(): Promise<void> {
    if (this.stopped) return Promise.reject(new Error("Notifications stopped"));
    if (this.listening) return Promise.resolve(); if (this.opening) return this.opening;
    clearTimeout(this.timer); this.timer = undefined;
    const generation = ++this.generation, lifetime = new AbortController(); this.lifetime = lifetime;
    this.opening = this.open(generation, lifetime).finally(() => { if (this.generation === generation) this.opening = undefined; });
    return this.opening;
  }

  /** Destroys the dedicated listening connection, pending waiter, subscriptions and retry timer; never ends the host pool. */
  close(): void {
    if (this.stopped) return; this.stopped = true; ++this.generation; clearTimeout(this.timer); this.timer = undefined;
    this.lifetime?.abort(); this.detach?.(); this.detach = undefined;
    this.client?.release(true); this.client = undefined; this.listening = false; this.opening = undefined; this.listeners.clear();
  }

  /** @param generation - Current stream incarnation. @param lifetime - Owned acquisition/LISTEN cancellation. @returns One bounded native connection attempt. */
  private async open(generation: number, lifetime: AbortController): Promise<void> {
    let client: PostgresNotificationClient | undefined;
    const deadline = setTimeout(() => lifetime.abort(), this.timeout);
    try {
      const acquisition = this.pool.connect().then(value => {
        if (lifetime.signal.aborted || generation !== this.generation) { value.release(true); throw new Error("Notifications stopped"); } return value;
      });
      client = await awaitHook(acquisition, lifetime.signal, this.timeout, "Socket closed"); this.client = client;
      const owned = client;
      /** @param value - Native channel/payload, never trusted content. */
      const notification = (value: { channel: string; payload?: string }): void => {
        if (this.client !== owned || value.channel !== this.channel) return;
        try {
          const wake = JSON.parse(value.payload ?? "") as { documentId: string; kind: PostgresWakeKind };
          if (typeof wake.documentId === "string" && ["head", "owner"].includes(wake.kind)) this.emit(wake.documentId, wake.kind);
        } catch { /* Malformed wakes cannot replace periodic durable checks. */ }
      };
      /** Drops only this stream generation; reconnection wakes all tracked durable checks. */
      const lost = (): void => { if (this.client === owned) this.drop(generation); };
      client.addListener("notification", notification); client.addListener("error", lost); client.addListener("end", lost);
      this.detach = () => { owned.removeListener("notification", notification); owned.removeListener("error", lost); owned.removeListener("end", lost); };
      await awaitHook(client.query(`LISTEN "${this.channel}"`), lifetime.signal, this.timeout, "Socket closed");
      if (lifetime.signal.aborted || generation !== this.generation) throw new Error("Notifications stopped");
      this.listening = true;
      for (const documentId of this.listeners.keys()) this.emit(documentId, "owner");
    } catch (error) { this.drop(generation); throw error; }
    finally { clearTimeout(deadline); }
  }

  /** @param generation - Dropped stream incarnation; late errors cannot close a replacement. */
  private drop(generation: number): void {
    if (generation !== this.generation) return;
    this.lifetime?.abort(); this.detach?.(); this.detach = undefined;
    this.client?.release(true); this.client = undefined; this.listening = false;
    if (!this.stopped && this.listeners.size && !this.timer) {
      this.timer = setTimeout(() => { this.timer = undefined; void this.start().catch(() => undefined); }, this.retry); this.timer.unref?.();
    }
  }

  /** @param documentId - Bound wake namespace. @param kind - Tiny lossy invalidation. */
  private emit(documentId: string, kind: PostgresWakeKind): void {
    for (const listener of this.listeners.get(documentId) ?? []) { try { listener(kind); } catch { /* An observer does not own the shared stream. */ } }
  }
}
