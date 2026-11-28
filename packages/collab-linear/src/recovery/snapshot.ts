import { Fragment, type Node, type Schema } from "@quirekit/pm-model";
import { Step } from "@quirekit/pm-transform";
import { plainJson } from "../protocol/json";
import type { DraftBase, DraftChange } from "./types";

/** Top-level blocks serialized per idle slice. */
const CHUNK = 200;

/**
 * Serializes a document across idle slices, a batch of top-level blocks at a
 * time, so a long document's base snapshot never blocks typing (proposal 7).
 * Documents are immutable, so the result is the document as it was passed.
 *
 * @param doc - Document.
 * @param idle - Schedules one slice.
 * @returns Plain JSON of the document.
 */
export function serializeInSlices(doc: Node, idle: (run: () => void) => void): Promise<unknown> {
  const head = doc.copy(Fragment.empty).toJSON() as Record<string, unknown>;
  const content: unknown[] = [];
  return new Promise((resolve, reject) => {
    const slice = (from: number) => idle(() => {
      try {
        for (let index = from; index < Math.min(doc.childCount, from + CHUNK); index++) content.push(doc.child(index).toJSON());
        if (from + CHUNK < doc.childCount) slice(from + CHUNK);
        else resolve(plainJson(content.length === 0 ? head : { ...head, content }));
      } catch (error) { reject(error); }
    });
    slice(0);
  });
}

/**
 * Rebuilds the editor document a log describes: its base, then every change
 * after it in order. Works without the server, for opening and exporting.
 *
 * @param schema - Editor schema.
 * @param base - Base snapshot.
 * @param changes - Logged changes.
 * @returns The document as the editor last showed it.
 */
export function replayDraft(schema: Schema, base: DraftBase, changes: readonly DraftChange[]): Node {
  let doc = schema.nodeFromJSON(base.doc);
  for (const change of changes) {
    if (change.index < base.through) continue;
    for (const json of change.steps) {
      const result = Step.fromJSON(schema, json).apply(doc);
      if (result.doc === null) throw new Error(`Draft change ${change.index} does not apply: ${result.failed ?? ""}`);
      doc = result.doc;
    }
  }
  return doc;
}
