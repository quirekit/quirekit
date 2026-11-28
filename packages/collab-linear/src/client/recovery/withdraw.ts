import type { Node, Schema } from "@quirekit/pm-model";
import type { Change } from "../../authority/types";
import { applyToDocument } from "../../delta/window";
import { invertDelta } from "../../delta/invert";
import { transform } from "../../delta/transform";
import { createApplicability } from "../../tokens/attrs";
import { encodeRange } from "../../tokens/encode";
import type { Delta } from "../../types";

/**
 * The authority's document as this client last saw it, rebuilt lazily: the
 * accepted changes are only applied when a rejection needs the document.
 */
export class ConfirmedDocument {
  private entries: Delta[] = [];

  /**
   * Starts from a document equal to the authority's at some version.
   *
   * @param base - Document.
   */
  constructor(private base: Node) {}

  /**
   * Records one accepted change.
   *
   * @param delta - Change in server order.
   */
  push(delta: Delta): void {
    this.entries.push(delta);
  }

  /**
   * Restarts from a document known to equal the authority's.
   *
   * @param doc - Document.
   */
  reset(doc: Node): void {
    this.base = doc;
    this.entries = [];
  }

  /**
   * Applies the recorded changes.
   *
   * @param schema - Editor schema.
   * @returns Authority document.
   */
  materialize(schema: Schema): Node {
    for (const delta of this.entries) this.base = applyToDocument(schema, this.base, delta);
    this.entries = [];
    return this.base;
  }
}

/** Unconfirmed work left after dropping changes that cannot stand. */
export interface Rebuild {
  /** Changes kept, rebased as if the dropped ones never happened. */
  readonly pending: Change[];
  /** Document the editor should show: the authority's plus the kept changes. */
  readonly target: Node;
  /** Sequence numbers of the dropped changes. */
  readonly dropped: readonly number[];
}

/**
 * Replays unconfirmed changes on the authority's document, dropping the
 * rejected one and any change that no longer produces a valid document.
 * Changes after a dropped one are transformed over its inverse, so only
 * edits made on the content it introduced disappear with it.
 *
 * @param schema - Editor schema.
 * @param confirmed - Authority document the first pending change is based on.
 * @param pending - Unconfirmed changes in order.
 * @param rejected - Sequence number the authority rejected, if any.
 * @returns Remaining work.
 */
export function rebuildPending(schema: Schema, confirmed: Node, pending: readonly Change[], rejected?: number): Rebuild {
  const applies = createApplicability(schema);
  const kept: Change[] = [];
  let target = confirmed;
  // Inverses of the dropped changes, kept in the frame of the next change to replay.
  let undo: Delta[] = [];
  const dropped: number[] = [];
  for (const change of pending) {
    let delta = change.delta;
    undo = undo.map((inverse) => {
      const rebased = transform(inverse, delta, true);
      const next = transform(delta, inverse, false);
      delta = rebased;
      return next;
    });
    let next: Node | undefined;
    if (change.seq !== rejected) {
      try { next = applyToDocument(schema, target, delta); } catch { next = undefined; }
    }
    if (next === undefined) {
      // The inverse lives on the document after the change, which is where the following changes start.
      undo.push(invertDelta(delta, encodeRange(target), target.attrs, applies));
      dropped.push(change.seq);
      continue;
    }
    target = next;
    kept.push({ ...change, delta });
  }
  return { pending: kept, target, dropped };
}
