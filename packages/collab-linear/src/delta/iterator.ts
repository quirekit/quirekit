import type { Op } from "../types";
import { deleteOp } from "./builder";
import { sliceShape } from "./shape";

/**
 * Returns the token length of one op.
 *
 * @param op - Op.
 * @returns Number of tokens it covers or inserts.
 */
export function opLength(op: Op): number {
  if ("retain" in op) return op.retain;
  return "insert" in op ? op.insert.length : op.delete;
}

/** Walks ops while allowing a caller to take part of the current one. */
export class OpIterator {
  private index = 0;
  private offset = 0;

  /**
   * Creates an iterator.
   *
   * @param ops - Ops to walk.
   */
  constructor(private readonly ops: readonly Op[]) {}

  /**
   * Tells whether ops remain.
   *
   * @returns Whether `next` can return an op.
   */
  hasNext(): boolean {
    return this.index < this.ops.length;
  }

  /**
   * Returns the current op without consuming it.
   *
   * @returns Op, or undefined once exhausted.
   */
  peek(): Op | undefined {
    return this.ops[this.index];
  }

  /**
   * Returns the kind of the current op.
   *
   * @returns Kind, or `retain` once exhausted (the implicit tail).
   */
  peekType(): "retain" | "insert" | "delete" {
    const op = this.ops[this.index];
    if (op === undefined || "retain" in op) return "retain";
    return "insert" in op ? "insert" : "delete";
  }

  /**
   * Returns the remaining length of the current op.
   *
   * @returns Length, or infinity once exhausted.
   */
  peekLength(): number {
    const op = this.ops[this.index];
    return op === undefined ? Number.POSITIVE_INFINITY : opLength(op) - this.offset;
  }

  /**
   * Takes up to `length` tokens of the current op.
   *
   * @param length - Maximum length.
   * @returns Op covering the taken part; an implicit retain once exhausted.
   */
  next(length = Number.POSITIVE_INFINITY): Op {
    const op = this.ops[this.index];
    if (op === undefined) return { retain: length };
    const available = opLength(op) - this.offset;
    const taken = Math.min(length, available);
    const start = this.offset;
    if (taken === available) { this.index++; this.offset = 0; } else this.offset += taken;
    if ("retain" in op) return op.patch === undefined ? { retain: taken } : { retain: taken, patch: op.patch };
    if ("delete" in op) return deleteOp(taken, op.structural === true, sliceShape(op.shape, start, start + taken));
    return { insert: op.insert.slice(start, start + taken) };
  }
}
