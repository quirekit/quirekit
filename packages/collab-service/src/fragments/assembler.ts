import type { FragmentAck, FragmentFrame, FragmentLimits, ReceivedFrame } from "./types";

/** A message whose pieces are still arriving. */
interface Assembly {
  readonly count: number;
  readonly pieces: (string | undefined)[];
  received: number;
  bytes: number;
  touched: number;
}

/** Thrown when a frame breaks the receiving limits; the connection closes. */
export class FragmentLimitError extends Error {}

/**
 * Receiving side of the fragment layer of one connection (R17). A message is
 * parsed only once every piece arrived; unfinished messages count against the
 * sender's byte budget from the first piece and are dropped when idle.
 */
export class FragmentAssembler {
  private readonly assemblies = new Map<string, Assembly>();
  private pending = 0;
  private readonly limits: { readonly [K in keyof FragmentLimits]-?: number };

  /**
   * @param limits - Receiving limits.
   * @param now - Clock in milliseconds.
   */
  constructor(limits: FragmentLimits = {}, private readonly now: () => number = Date.now) {
    this.limits = { maxFrameBytes: limits.maxFrameBytes ?? 1024 * 1024, maxPendingBytes: limits.maxPendingBytes ?? 16 * 1024 * 1024,
      maxMessageBytes: limits.maxMessageBytes ?? 64 * 1024 * 1024, idleMs: limits.idleMs ?? 30_000 };
  }

  /** @returns Bytes of unfinished messages. */
  get pendingBytes(): number { return this.pending; }

  /**
   * Accepts one frame.
   *
   * @param frame - Frame text.
   * @returns The complete message, an acknowledgement to send, or the other side's acknowledgement.
   * @throws FragmentLimitError when the frame or the unfinished bytes exceed the limits, or the frame is malformed.
   */
  receive(frame: string): ReceivedFrame {
    if (frame.length > this.limits.maxFrameBytes) throw new FragmentLimitError("Frame too large");
    const parsed: unknown = JSON.parse(frame);
    if (!isFrame(parsed, "fragment") && !isFrame(parsed, "fragment-ack")) return { message: parsed };
    if (parsed.type === "fragment-ack") return { acked: { type: "fragment-ack", id: parsed.id, index: parsed.index } };
    return this.piece(parsed);
  }

  /** Drops unfinished messages without a new piece within the idle limit. */
  sweep(): void {
    const cutoff = this.now() - this.limits.idleMs;
    for (const [id, assembly] of this.assemblies) if (assembly.touched <= cutoff) this.drop(id, assembly);
  }

  /** @param piece - One fragment. @returns Acknowledgement and, when complete, the message. */
  private piece(piece: FragmentFrame): ReceivedFrame {
    let assembly = this.assemblies.get(piece.id);
    if (assembly === undefined) {
      if (!Number.isInteger(piece.count) || piece.count < 1) throw new FragmentLimitError("Malformed fragment");
      assembly = { count: piece.count, pieces: new Array<string | undefined>(piece.count), received: 0, bytes: 0, touched: 0 };
      this.assemblies.set(piece.id, assembly);
    }
    if (!Number.isInteger(piece.index) || piece.index < 0 || piece.index >= assembly.count || piece.count !== assembly.count) throw new FragmentLimitError("Malformed fragment");
    const ack: FragmentAck = { type: "fragment-ack", id: piece.id, index: piece.index };
    assembly.touched = this.now();
    if (assembly.pieces[piece.index] !== undefined) return { ack };
    assembly.pieces[piece.index] = piece.data;
    assembly.received++; assembly.bytes += piece.data.length; this.pending += piece.data.length;
    if (this.pending > this.limits.maxPendingBytes || assembly.bytes > this.limits.maxMessageBytes) throw new FragmentLimitError("Unfinished messages exceed the budget");
    if (assembly.received < assembly.count) return { ack };
    this.drop(piece.id, assembly);
    return { ack, message: JSON.parse(assembly.pieces.join("")) };
  }

  /** @param id - Message id. @param assembly - Its pieces, released from the budget. */
  private drop(id: string, assembly: Assembly): void {
    this.assemblies.delete(id);
    this.pending -= assembly.bytes;
  }
}

/** @param value - Parsed frame. @param type - Frame kind. @returns Whether it is that fragment-layer frame. */
function isFrame<T extends "fragment" | "fragment-ack">(value: unknown, type: T): value is T extends "fragment" ? FragmentFrame : FragmentAck {
  return typeof value === "object" && value !== null && (value as { type?: unknown }).type === type && typeof (value as { id?: unknown }).id === "string";
}
