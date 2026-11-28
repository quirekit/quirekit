import { sameAttrs } from "../tokens/decode";
import type { DeleteOp, Delta, Op, Patch, ShapeItem, Token } from "../types";
import { joinShapes, shapeOf } from "./shape";

/**
 * Builds a delete op.
 *
 * @param count - Tokens removed.
 * @param structural - Whether the run removes a whole node.
 * @param shape - What the run removes.
 * @returns Op.
 */
export function deleteOp(count: number, structural: boolean, shape: readonly ShapeItem[]): DeleteOp {
  return structural ? { delete: count, structural: true, shape } : { delete: count, shape };
}

/** One run of deleted tokens with the same structural kind. */
export interface DeleteRun {
  /** Tokens in the run. */
  readonly length: number;
  /** Whether the run consists of whole nodes. */
  readonly structural: boolean;
}

/**
 * Splits deleted tokens into runs of whole nodes and runs of partial content.
 * A whole node is an open token whose close is deleted too, with everything
 * between, or a block leaf. Text and the boundaries of nodes that are only
 * partly deleted form the other runs, so a deletion from the middle of one
 * paragraph to the middle of another is structural only for the paragraphs
 * it removes completely.
 *
 * @param tokens - Deleted tokens.
 * @returns Runs in order.
 */
export function deleteRuns(tokens: readonly Token[]): DeleteRun[] {
  // Whole-node ranges nest, so only outermost ones need recording: an inner range ends before its outer one does.
  const whole: [number, number][] = [];
  const open: number[] = [];
  tokens.forEach((token, index) => {
    if (token.k === "o") open.push(index);
    else if (token.k === "x") {
      const start = open.pop();
      if (start === undefined) return;
      while (whole.length > 0 && whole[whole.length - 1]![0] > start) whole.pop();
      whole.push([start, index + 1]);
    } else if (token.k === "l" && !token.i && (whole.length === 0 || whole[whole.length - 1]![1] <= index)) whole.push([index, index + 1]);
  });
  const runs: DeleteRun[] = [];
  const add = (length: number, structural: boolean) => {
    if (length <= 0) return;
    const last = runs[runs.length - 1];
    if (last !== undefined && last.structural === structural) runs[runs.length - 1] = { length: last.length + length, structural };
    else runs.push({ length, structural });
  };
  let at = 0;
  for (const [start, end] of whole) { add(start - at, false); add(end - start, true); at = end; }
  add(tokens.length - at, false);
  return runs;
}

/** Collects ops in canonical form: adjacent compatible ops merge, inserts precede deletes. */
export class DeltaBuilder {
  private readonly ops: Op[] = [];

  /**
   * Keeps `count` tokens.
   *
   * @param count - Token count.
   * @param patch - Optional attribute patch.
   * @returns This builder.
   */
  retain(count: number, patch?: Patch): this {
    if (count <= 0) return this;
    const value = patch !== undefined && Object.keys(patch).length > 0 ? patch : undefined;
    const last = this.ops[this.ops.length - 1];
    if (last !== undefined && "retain" in last && samePatch(last.patch, value)) {
      this.ops[this.ops.length - 1] = { retain: last.retain + count, patch: last.patch };
    } else this.ops.push(value === undefined ? { retain: count } : { retain: count, patch: value });
    return this;
  }

  /**
   * Inserts tokens.
   *
   * @param tokens - Tokens.
   * @returns This builder.
   */
  insert(tokens: readonly Token[]): this {
    if (tokens.length === 0) return this;
    const last = this.ops[this.ops.length - 1];
    if (last !== undefined && "insert" in last) this.ops[this.ops.length - 1] = { insert: [...last.insert, ...tokens] };
    else if (last !== undefined && "delete" in last) {
      // Insert-before-delete keeps one canonical order for the same edit.
      const before = this.ops[this.ops.length - 2];
      if (before !== undefined && "insert" in before) this.ops[this.ops.length - 2] = { insert: [...before.insert, ...tokens] };
      else this.ops.splice(this.ops.length - 1, 0, { insert: tokens });
    } else this.ops.push({ insert: tokens });
    return this;
  }

  /**
   * Removes `count` tokens.
   *
   * @param count - Token count.
   * @param structural - Whether the removed tokens are whole nodes.
   * @param shape - What the run removes.
   * @returns This builder.
   */
  delete(count: number, structural: boolean, shape: readonly ShapeItem[]): this {
    if (count <= 0) return this;
    const last = this.ops[this.ops.length - 1];
    if (last !== undefined && "delete" in last && (last.structural === true) === structural) {
      this.ops[this.ops.length - 1] = deleteOp(last.delete + count, structural, joinShapes(last.shape, shape));
    } else this.ops.push(deleteOp(count, structural, shape));
    return this;
  }

  /**
   * Removes the given tokens, marking the runs of whole nodes structural.
   *
   * @param tokens - Tokens removed at the current position.
   * @returns This builder.
   */
  deleteTokens(tokens: readonly Token[]): this {
    let at = 0;
    for (const run of deleteRuns(tokens)) {
      this.delete(run.length, run.structural, shapeOf(tokens.slice(at, at + run.length)));
      at += run.length;
    }
    return this;
  }

  /**
   * Appends any op.
   *
   * @param op - Op.
   * @returns This builder.
   */
  push(op: Op): this {
    if ("retain" in op) return this.retain(op.retain, op.patch);
    return "insert" in op ? this.insert(op.insert) : this.delete(op.delete, op.structural === true, op.shape);
  }

  /**
   * Finishes the delta, dropping a trailing plain retain.
   *
   * @param root - Document attribute patch.
   * @returns Delta.
   */
  build(root?: Patch): Delta {
    const last = this.ops[this.ops.length - 1];
    if (last !== undefined && "retain" in last && last.patch === undefined) this.ops.pop();
    return root !== undefined && Object.keys(root).length > 0 ? { ops: this.ops, root } : { ops: this.ops };
  }
}

/**
 * Compares two optional patches.
 *
 * @param left - First patch.
 * @param right - Second patch.
 * @returns Whether both are absent or equal.
 */
export function samePatch(left: Patch | undefined, right: Patch | undefined): boolean {
  if (left === undefined || right === undefined) return left === right;
  return left === right || sameAttrs(left, right);
}

/**
 * Tells whether a delta changes nothing.
 *
 * @param delta - Delta.
 * @returns Whether it is empty.
 */
export function isEmptyDelta(delta: Delta): boolean {
  return delta.ops.length === 0 && (delta.root === undefined || Object.keys(delta.root).length === 0);
}
