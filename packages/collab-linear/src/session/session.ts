import { v4 as uuidv4 } from "uuid";
import type { Transaction } from "@quirekit/pm-state";
import type { LinearClient } from "../client/client";
import { systemClock, Timer } from "../protocol/clock";
import type { ServerMessage } from "../protocol/types";
import { adopt, ingest, result } from "./confirm";
import { SessionGuard } from "./guard";
import { resolveLimits } from "./limits";
import { SessionLink } from "./link";
import { PresenceExpiry } from "./presence";
import { PullTracker } from "./pulls";
import { flush, transmit } from "./submit";
import type { ReadOnlyCause, SessionCore, SessionOptions } from "./types";

type Message<T extends ServerMessage["type"]> = Extract<ServerMessage, { type: T }>;

/**
 * A client's session with a route C room over the section 6 protocol. It
 * owns the connection and the protocol state around a `LinearClient`: one
 * in-flight submission at a time (R1), confirmation by entries (R3), gap
 * pulls (R4), stage deadlines (R5), reconnects through `welcome.last` (R6),
 * resets on a generation or hash change (R7), limits (R8), revocation (R14)
 * and drains (R19).
 */
export class LinearSession {
  private readonly core: SessionCore;
  private readonly carets: PresenceExpiry;
  private readonly flushTimer: Timer;
  private readonly drainTimer: Timer;
  private readonly helloTimer: Timer;
  private hello: string | null = null;
  private joined = false;

  /** @param client - Protocol client bound to the editor. @param options - Transport, compatibility and host callbacks. */
  constructor(readonly client: LinearClient, options: SessionOptions) {
    const clock = options.clock ?? systemClock, limits = resolveLimits(options.limits), events = options.events ?? {}, newId = options.id ?? uuidv4;
    this.flushTimer = new Timer(clock); this.drainTimer = new Timer(clock); this.helloTimer = new Timer(clock);
    this.carets = new PresenceExpiry(clock, events);
    const link = new SessionLink(options.transport, clock, limits, {
      opened: () => this.sendHello(),
      message: (message) => this.receive(message as ServerMessage),
      acked: (id) => { if (id === this.core.upload) this.core.inflight?.acknowledged(); },
      heartbeat: () => this.core.send({ type: "ping" }),
      closed: (reason) => this.disconnected(reason)
    });
    const pulls = new PullTracker(clock, limits, (request, version) => this.core.send({ type: "pull", request, version }), () => link.replace("pull-failed"), newId);
    this.core = {
      client, options, clock, limits, events, link, pulls, guard: new SessionGuard(client, clock, limits, events), newId,
      generation: null, hash: null, welcomed: false, inflight: null, upload: null, watermark: 0, freshJoin: false, draining: false, closeReason: null,
      schedule: () => { if (!this.flushTimer.armed) this.flushTimer.set(0, () => flush(this.core)); },
      sendHello: () => this.sendHello(),
      drained: () => this.drained(),
      send: (message) => { link.send({ ...message, generation: this.core.generation }); }
    };
  }

  /** @returns Whether the session is connected and welcomed. */
  get online(): boolean { return this.core.welcomed; }

  /** @returns Why local edits stopped, or null while they flow. */
  get readOnly(): ReadOnlyCause | null { return this.core.guard.cause; }

  /** @returns Storage generation the session follows. */
  get currentGeneration(): string | null { return this.core.generation; }

  /** @returns Whether a submission is in flight. */
  get busy(): boolean { return this.core.inflight !== null; }

  /** Connects. */
  start(): void { this.core.guard.offline(); this.core.link.start(); }

  /** Leaves the room for good. */
  stop(): void {
    this.core.send({ type: "leave" }); this.core.link.stop();
    this.drainTimer.clear(); this.flushTimer.clear(); this.helloTimer.clear(); this.core.guard.stop();
  }

  /** @param transaction - Editor transaction that changed the document, if known. */
  changed(transaction?: Transaction): void {
    this.client.capture(transaction);
    // A single change over the per-change limit cannot be sent; it is undone locally and kept for recovery (R17).
    const newest = this.client.newestUnsent();
    if (newest !== undefined && newest.bytes > this.core.limits.changeBytes) this.client.withdraw(newest.seq, "change-too-large");
    if (this.core.guard.check()) this.core.schedule();
  }

  /**
   * @param anchor - Selection anchor in the editor.
   * @param head - Selection head.
   * @param ranges - Selected ranges when the selection is not one text range, such as table cells.
   */
  publishPresence(anchor: number, head: number, ranges?: readonly { readonly from: number; readonly to: number }[]): void {
    if (!this.core.welcomed) return;
    const from = this.client.sharePosition(anchor), to = this.client.sharePosition(head);
    // Positions shared in one call are all against the client's current version.
    const shared = ranges?.map((range) => [this.client.sharePosition(range.from).pos, this.client.sharePosition(range.to).pos] as const);
    this.core.send({ type: "presence", version: from.version, anchor: from.pos, head: to.pos, ...(shared === undefined || shared.length === 0 ? {} : { ranges: shared }) });
  }

  /**
   * Takes the member's caret away from the others at once while the session stays connected, such as when the
   * document goes to the background. The next `publishPresence` shows it again. Servers before 0.5.4 ignore it,
   * and the caret then goes when it expires.
   */
  withdrawPresence(): void {
    if (this.core.welcomed) this.core.send({ type: "away" });
  }

  /** Sends the hello of a new connection, or again after the client id changed. */
  private sendHello(): void {
    const core = this.core;
    core.welcomed = false;
    this.hello = core.newId();
    // A hello held by a stalled room gets no welcome; the connection is replaced like a stalled upload.
    this.helloTimer.set(core.limits.uploadMs, () => core.link.replace("hello-timeout"));
    core.freshJoin = !this.joined;
    core.send({ type: "hello", request: this.hello, client: this.client.id, version: core.hash === null ? -1 : this.client.stats.version,
      hash: core.hash, compat: core.options.compat, token: core.options.token() });
  }

  /** @param message - Server message. */
  private receive(message: ServerMessage): void {
    const core = this.core;
    if (message.type === "ping") { core.send({ type: "pong" }); return; }
    if (message.type === "pong") { this.behind(message); return; }
    if (message.type === "welcome") { this.welcome(message); return; }
    // Before the welcome and across generations, messages describe another state (6.1).
    if (!core.welcomed || message.generation !== core.generation) return;
    const inflight = core.inflight;
    switch (message.type) {
      case "entries": if (message.request === undefined || core.pulls.answer(message.request)) ingest(core, message.start, message.entries); break;
      case "snapshot": if (core.pulls.answer(message.request)) adopt(core, message.doc, message.version, message.hash); break;
      case "queued": if (inflight?.attempt === message.attempt) inflight.queued(message.position); break;
      case "started": if (inflight?.attempt === message.attempt) inflight.started(); break;
      case "result": if (inflight?.attempt === message.attempt) result(core, message); break;
      case "busy": if (inflight?.attempt === message.attempt) inflight.busy(message.retryMs, () => transmit(core)); break;
      case "forbidden": core.inflight?.answered(); core.inflight = null; core.guard.stopEditing("forbidden"); break;
      case "presence": this.presence(message); break;
      case "leave": this.carets.leave(message.client); break;
      case "drain": this.drain(message.deadline); break;
    }
  }

  /** @param pong - Heartbeat answer; a room ahead of a client with nothing coming means a lost broadcast. */
  private behind(pong: Message<"pong">): void {
    const core = this.core;
    if (!core.welcomed || pong.generation !== core.generation || pong.version === undefined) return;
    if (pong.version > this.client.stats.version && core.pulls.outstanding === null && !this.client.resetting) core.pulls.pull(this.client.stats.version);
  }

  /** @param message - Welcome answering the current hello. */
  private welcome(message: Message<"welcome">): void {
    const core = this.core;
    if (message.request !== this.hello) return;
    this.hello = null; this.helloTimer.clear();
    // A retired client id resets to the attached document under a new id (L7).
    if (message.refused === "expired" && message.snapshot !== undefined) {
      core.generation = message.generation;
      adopt(core, message.snapshot, message.version, message.hash);
      return;
    }
    if (message.refused !== undefined) { core.guard.stopEditing(message.refused); core.link.stop(); return; }
    const known = core.generation;
    core.generation = message.generation;
    core.welcomed = true; this.joined = true;
    core.link.healthy(); core.guard.online(); core.events.status?.(true);
    // A new generation, a hash the room does not hold, or a room behind the client arrive as a snapshot (R7).
    if (message.snapshot !== undefined || (known !== null && known !== message.generation)) {
      if (message.snapshot === undefined) { core.pulls.pull(-1); return; }
      adopt(core, message.snapshot, message.version, message.hash);
      return;
    }
    ingest(core, this.client.stats.version, message.entries ?? []);
    if (!core.welcomed) return;
    // Entries first, then the last receipt; only an attempt the room never saw is sent again (R6).
    if (core.inflight !== null && message.last?.attempt === core.inflight.attempt) result(core, message.last);
    else if (core.inflight !== null && core.inflight.pending === null) transmit(core);
    core.schedule();
  }

  /** @param reason - Why the connection ended. */
  private disconnected(reason: string): void {
    const core = this.core;
    core.welcomed = false; core.upload = null; core.closeReason = reason; this.hello = null; this.helloTimer.clear();
    core.inflight?.suspend();
    core.pulls.reset(); this.carets.clear();
    core.guard.offline();
    core.events.status?.(false);
    // A retired client id cannot submit again; the next hello asks for a snapshot and a reset (L7).
    if (reason === "expired") core.hash = null;
  }

  /** @param message - Another member's caret. */
  private presence(message: Message<"presence">): void {
    this.carets.touch(message.client);
    const at = (pos: number) => ({ version: message.version, pos });
    this.core.events.presence?.(message.client, { name: message.name, ...(message.user === undefined ? {} : { userId: message.user }), anchor: at(message.anchor), head: at(message.head),
      ...(message.ranges === undefined ? {} : { ranges: message.ranges.map(([from, to]) => ({ from: at(from), to: at(to) })) }) });
  }

  /** @param deadline - Epoch milliseconds when the server closes (R19). */
  private drain(deadline: number): void {
    const core = this.core;
    if (core.draining) return;
    core.draining = true;
    core.events.draining?.(deadline);
    this.drainTimer.set(Math.max(0, deadline - core.clock.now()), () => { core.guard.keep("drain"); this.drained(); });
    core.schedule();
  }

  /** The drain finished or ran out: the host reloads. */
  private drained(): void {
    this.drainTimer.clear();
    this.core.link.stop();
    this.core.events.reload?.();
  }
}
