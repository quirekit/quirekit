import { Schema } from "@quirekit/pm-model";
import { EditorState } from "@quirekit/pm-state";
import { describe, expect, it } from "vitest";
import { hintsOf } from "../client/hints";
import { diffDocuments } from "../diff/docs";

const schema = new Schema({
  nodes: { doc: { content: "paragraph+" }, paragraph: { content: "text*" }, text: {} },
  marks: { bold: {} }
});

/**
 * Lists the base positions a change deletes.
 *
 * @param ops - Change ops.
 * @returns Deleted positions.
 */
function deletedPositions(ops: ReturnType<typeof diffDocuments>["ops"]): number[] {
  const out: number[] = [];
  let pos = 0;
  for (const op of ops) {
    if ("retain" in op) pos += op.retain;
    else if ("delete" in op) { for (let i = 0; i < op.delete; i++) out.push(pos + i); pos += op.delete; }
  }
  return out;
}

describe("a change follows the ranges its steps edited (proposal 7, 8.2 item 15)", () => {
  it("places each deletion of a repeated letter where the step made it, with many steps", () => {
    const doc = schema.node("doc", null, Array.from({ length: 80 }, () => schema.node("paragraph", null, [schema.text("aaaa")])));
    const state = EditorState.create({ doc });
    const tr = state.tr;
    const expected: number[] = [];
    // Delete the third letter of every paragraph, from the end so earlier positions stay put.
    for (let index = 79; index >= 0; index--) {
      const pos = index * 6 + 1 + 2;
      tr.delete(pos, pos + 1);
      expected.unshift(pos);
    }
    const delta = diffDocuments(schema, doc, tr.doc, hintsOf(tr));
    expect(deletedPositions(delta.ops)).toEqual(expected);
  });

  it("keeps formatting in one paragraph and typing in another as separate, exact changes", () => {
    const doc = schema.node("doc", null, Array.from({ length: 10 }, (_, index) => schema.node("paragraph", null, [schema.text(`p${index}aa`)])));
    const state = EditorState.create({ doc });
    const tr = state.tr.addMark(2, 4, schema.marks.bold!.create()).insertText("x", 9 * 6 + 2);
    const delta = diffDocuments(schema, doc, tr.doc, hintsOf(tr));
    const patched = delta.ops.filter((op) => "retain" in op && op.patch !== undefined);
    expect(patched).toEqual([{ retain: 2, patch: { "m:bold": true } }]);
    expect(delta.ops.filter((op) => "insert" in op)).toHaveLength(1);
  });
});
