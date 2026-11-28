import type { LinearConnection } from "../server/connection";
import type { SessionHandlers } from "../session/types";

/** Faults a test turns on and off while the room runs (proposal 9.3). */
export interface Faults {
  /** Smallest one-way delay in milliseconds. */
  minDelay: number;
  /** Largest one-way delay; with `reorder` each frame draws its own delay, otherwise frames keep their order. */
  maxDelay: number;
  /** Probability that a frame is lost. */
  drop: number;
  /** Probability that a frame is delivered twice. */
  duplicate: number;
  /** Whether frames of one connection may overtake each other. */
  reorder: boolean;
  /** Drops frames this returns true for, by direction and parsed message. */
  lose?: ((direction: "up" | "down", message: { readonly type: string } & Record<string, unknown>) => boolean) | undefined;
  /** Holds every client frame except pings, while the server still answers heartbeats. */
  stall: boolean;
  /** Upload bandwidth in bytes per millisecond; frames up then queue behind each other. */
  upload?: number | undefined;
}

/** One frame the network carried. */
export interface Carried {
  /** Index of the connection in `pipes`. */
  readonly pipe: number;
  /** Direction. */
  readonly direction: "up" | "down";
  /** Message type. */
  readonly type: string;
  /** Send time. */
  readonly at: number;
}

/** One client connection through the network. */
export interface Pipe {
  /** Server side. */
  readonly server: LinearConnection;
  /** Client callbacks. */
  readonly handlers: SessionHandlers;
  /** Whether it ended. */
  closed: boolean;
  /** Frames held during a stall. */
  readonly held: string[];
}
