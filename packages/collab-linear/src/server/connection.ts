import { FragmentAssembler, writeFrames } from "@quirekit/collab-service";
import { isReservedClient } from "../protocol/behalf";
import type { ClientMessage, ServerMessage } from "../protocol/types";
import type { LinearRoom } from "./room";
import type { ConnectionOptions, ConnectionOutput, LinearActor, LinearPeer } from "./types";

/**
 * One client connection to a route C room: frames in and out through the
 * fragment layer (R17), the host's authentication, heartbeats, and the
 * generation check on every message after the hello (6.1). Messages are
 * handled in arrival order; the hello's authentication is the only wait.
 */
export class LinearConnection {
  private peer: LinearPeer | null = null;
  private actor: LinearActor | null = null;
  private readonly assembler: FragmentAssembler;
  private chain: Promise<void> = Promise.resolve();
  private closed = false;

  /**
   * @param room - Room of the document.
   * @param output - Sends frames and closes the transport.
   * @param options - Authentication and frame limits.
   */
  constructor(private readonly room: LinearRoom, private readonly output: ConnectionOutput, private readonly options: ConnectionOptions) {
    this.assembler = new FragmentAssembler({ maxFrameBytes: options.frameBytes ?? 1024 * 1024 }, options.now);
  }

  /** @param frame - Received frame; a malformed one closes the connection. */
  receive(frame: string): void {
    if (this.closed) return;
    let received;
    try { received = this.assembler.receive(frame); } catch { this.close("bad-frame"); return; }
    if (received.ack !== undefined) this.output.send(JSON.stringify(received.ack));
    if (received.message === undefined) return;
    const message = received.message as ClientMessage;
    this.chain = this.chain.then(() => this.handle(message)).catch(() => this.close("internal-error"));
  }

  /**
   * Applies a change of the host's authorization (R14): losing write access
   * is answered with `forbidden`, losing read access closes the connection.
   *
   * @param actor - New authorization, or null when the actor may no longer read.
   */
  authorize(actor: LinearActor | null): void {
    if (actor === null) { this.close("forbidden"); return; }
    const lost = this.actor?.writable === true && !actor.writable;
    this.actor = actor;
    if (lost && this.peer !== null) this.peer.send({ type: "forbidden", generation: this.room.generation });
  }

  /** The transport closed. */
  closedByClient(): void {
    if (this.closed) return;
    this.closed = true;
    if (this.peer !== null) this.room.leave(this.peer);
  }

  /** @param message - Client message in arrival order. @returns Completion of its handling. */
  private async handle(message: ClientMessage): Promise<void> {
    if (this.closed) return;
    // The version lets an idle client notice a broadcast it missed.
    if (message.type === "ping") { this.send({ type: "pong", generation: this.room.generation, ...(this.peer === null ? {} : { version: this.room.version }) }); return; }
    if (message.type === "hello") { await this.hello(message); return; }
    const peer = this.peer;
    if (peer === null || message.generation !== this.room.generation) return;
    if (message.type === "submit") await this.room.submit(peer, message);
    else if (message.type === "pull") this.room.pull(peer, message);
    else if (message.type === "presence") this.room.presence(peer, message);
    else if (message.type === "away") this.room.away(peer);
    else if (message.type === "leave") { this.room.leave(peer); this.peer = null; }
  }

  /** @param message - Hello; a new client id on the same connection replaces the previous peer. */
  private async hello(message: Extract<ClientMessage, { type: "hello" }>): Promise<void> {
    const actor = this.actor ?? await this.options.authenticate(message.token);
    if (this.closed) return;
    if (isReservedClient(message.client)) { this.close("bad-client"); return; }
    if (actor === null) { this.send({ type: "welcome", generation: this.room.generation, request: message.request, version: this.room.version, hash: "", refused: "forbidden" }); return; }
    this.actor = actor;
    if (this.peer !== null) this.room.leave(this.peer);
    const connection = this;
    this.peer = {
      client: message.client,
      get actor() { return connection.actor!; },
      send: (outgoing) => this.send(outgoing),
      close: (reason) => this.close(reason)
    };
    this.room.hello(this.peer, message);
  }

  /** @param message - Server message, fragmented when large. */
  private send(message: ServerMessage): void {
    if (this.closed) return;
    for (const frame of writeFrames(message, this.options.frameBytes ?? 1024 * 1024)) this.output.send(frame);
  }

  /** @param reason - Why the server closes the connection. */
  private close(reason: string): void {
    if (this.closed) return;
    this.closedByClient();
    this.output.close(reason);
  }
}
