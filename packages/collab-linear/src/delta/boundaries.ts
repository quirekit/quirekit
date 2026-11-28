import type { CloseToken, Delta, OpenToken, Token } from "../types";
import { shapeTokens } from "./shape";

/** A close and an open one change removes together, joining two nodes. */
interface BoundaryPair {
  /** Base position of the removed close token. */
  readonly close: number;
  /** Base position of the removed open token. */
  readonly open: number;
  /** The removed close token. */
  readonly closeToken: CloseToken;
  /** The removed open token. */
  readonly openToken: OpenToken;
}

/** A node with no content that a change removes as an outermost whole node. */
interface EmptyNode {
  /** Base position of its open token; the close follows it. */
  readonly open: number;
  /** The open token. */
  readonly token: OpenToken;
}

/** What one change does to node boundaries, in base positions. */
interface BoundaryFacts {
  /** Removed ranges `[from, to)`. */
  readonly removed: readonly (readonly [number, number])[];
  /** Base positions where the change inserts. */
  readonly inserts: ReadonlySet<number>;
  /** Boundaries removed as join pairs. */
  readonly pairs: readonly BoundaryPair[];
  /** Empty nodes removed whole. */
  readonly empties: readonly EmptyNode[];
}

/** How a transformed change must differ from its plain transformation. */
export interface BoundaryPlan {
  /** Base positions the change would remove but keeps. */
  readonly keep: ReadonlySet<number>;
  /** Tokens the change puts back where the applied change removed them, by base position. */
  readonly restore: ReadonlyMap<number, Token>;
  /** Base positions where the change's inserts survive the applied change's removal. */
  readonly sheltered: ReadonlySet<number>;
}

/**
 * Plans how `b` treats node boundaries after `a`, so removed boundaries take
 * effect in pairs and an empty node keeps concurrent content (proposal 5.1,
 * rules 4 and 6). Every rule has a mirror for the other direction, so both
 * server orders reach the same document.
 *
 * @param a - Change already applied.
 * @param b - Change to transform.
 * @returns Adjustments to `b`.
 */
export function planBoundaries(a: Delta, b: Delta): BoundaryPlan {
  const left = boundaryFacts(a), right = boundaryFacts(b);
  const keep = new Set<number>(), restore = new Map<number, Token>(), sheltered = new Set<number>();
  // A join half of whose boundaries the other side removed no longer joins: keep the other half.
  for (const pair of right.pairs) {
    const close = removes(left, pair.close), open = removes(left, pair.open);
    if (close !== open) keep.add(close ? pair.open : pair.close);
  }
  // The mirror: the other side's join lost a half to this change, so put back the half it removed.
  for (const pair of left.pairs) {
    const close = removes(right, pair.close), open = removes(right, pair.open);
    if (close && !open) restore.set(pair.open, pair.openToken);
    if (open && !close) restore.set(pair.close, pair.closeToken);
  }
  // Content inserted into an empty node keeps the node: the remover keeps it, the inserter puts it back.
  for (const empty of right.empties) {
    if (left.inserts.has(empty.open + 1) && !removes(left, empty.open)) { keep.add(empty.open); keep.add(empty.open + 1); }
  }
  for (const empty of left.empties) {
    if (right.inserts.has(empty.open + 1) && !removes(right, empty.open)) {
      restore.set(empty.open, empty.token);
      restore.set(empty.open + 1, { k: "x" });
      sheltered.add(empty.open + 1);
    }
  }
  return { keep, restore, sheltered };
}

/**
 * Collects boundary facts of one change. Join pairs and empty nodes are found
 * within each run of consecutive deletions: unmatched closes pair with
 * unmatched opens from the innermost outwards.
 *
 * @param delta - Change.
 * @returns Facts in base positions.
 */
function boundaryFacts(delta: Delta): BoundaryFacts {
  const removed: [number, number][] = [], inserts = new Set<number>();
  const pairs: BoundaryPair[] = [], empties: EmptyNode[] = [];
  let base = 0;
  let run: [number, Exclude<Token, { k: "c" }>][] = [];
  const finish = () => { analyzeRun(run, pairs, empties); run = []; };
  for (const op of delta.ops) {
    if ("insert" in op) { inserts.add(base); continue; }
    if ("retain" in op) { finish(); base += op.retain; continue; }
    for (const [offset, token] of shapeTokens(op.shape)) run.push([base + offset, token]);
    const last = removed[removed.length - 1];
    if (last !== undefined && last[1] === base) last[1] = base + op.delete; else removed.push([base, base + op.delete]);
    base += op.delete;
  }
  finish();
  return { removed, inserts, pairs, empties };
}

/**
 * Finds join pairs and outermost empty nodes in one run of removed tokens.
 *
 * @param run - Removed boundary and leaf tokens with base positions.
 * @param pairs - Receives join pairs.
 * @param empties - Receives empty nodes.
 */
function analyzeRun(run: readonly [number, Exclude<Token, { k: "c" }>][], pairs: BoundaryPair[], empties: EmptyNode[]): void {
  const stack: [number, OpenToken][] = [];
  const closes: [number, CloseToken][] = [];
  for (const [pos, token] of run) {
    if (token.k === "o") { stack.push([pos, token]); continue; }
    if (token.k !== "x") continue;
    const opened = stack.pop();
    if (opened === undefined) { closes.push([pos, token]); continue; }
    if (opened[0] === pos - 1 && stack.length === 0) empties.push({ open: opened[0], token: opened[1] });
  }
  // Remaining opens are unmatched; the innermost close pairs with the innermost open.
  for (let index = 0; index < Math.min(closes.length, stack.length); index++) {
    const [close, closeToken] = closes[closes.length - 1 - index]!;
    const [open, openToken] = stack[index]!;
    pairs.push({ close, open, closeToken, openToken });
  }
}

/**
 * Tells whether a change removes the base token at a position.
 *
 * @param facts - Change facts.
 * @param pos - Base position.
 * @returns Whether it is removed.
 */
function removes(facts: BoundaryFacts, pos: number): boolean {
  return facts.removed.some(([from, to]) => pos >= from && pos < to);
}
