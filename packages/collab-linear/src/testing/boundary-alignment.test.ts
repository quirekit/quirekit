import { Schema, type Node } from "@quirekit/pm-model";
import { EditorState, type Transaction } from "@quirekit/pm-state";
import { describe, expect, it } from "vitest";
import { Authority } from "../authority/authority";
import { LinearClient } from "../client/client";
import { diffDocuments } from "../diff/docs";
import { slideSegments } from "../diff/slide";
import { hintsOf } from "../client/hints";
import type { Delta } from "../types";

const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: { group: "block", content: "inline*" },
    blockquote: { group: "block", content: "block+" },
    table: { group: "block", content: "row+" },
    row: { content: "cell+" },
    cell: { content: "block+" },
    text: { group: "inline" },
    image: { group: "inline", inline: true }
  }
});

const p = (text: string) => schema.node("paragraph", null, text === "" ? [] : [schema.text(text)]);
const row = (...texts: string[]) => schema.node("row", null, texts.map((text) => schema.node("cell", null, [p(text)])));

/**
 * @param delta - Delta.
 * @returns Each insert with the base position it applies at.
 */
function inserts(delta: Delta): { readonly at: number; readonly kinds: string }[] {
  const out: { at: number; kinds: string }[] = [];
  let at = 0;
  for (const op of delta.ops) {
    if ("insert" in op) out.push({ at, kinds: op.insert.map((token) => token.k === "o" ? `o:${token.t}` : token.k).join(" ") });
    else at += "delete" in op ? op.delete : op.retain;
  }
  return out;
}

/**
 * Two members edit one document from the same version; the second edit reaches the authority last.
 *
 * @param doc - Starting document.
 * @param first - Edit that arrives first.
 * @param second - Edit that arrives second.
 * @returns The second submission's result and the authority document.
 */
function race(doc: Node, first: (state: EditorState) => Transaction, second: (state: EditorState) => Transaction) {
  const authority = new Authority(schema, doc);
  const members = ["a", "b"].map((id) => {
    let state = EditorState.create({ doc });
    const client = new LinearClient({ getState: () => state, dispatch: (tr) => { state = state.apply(tr); } }, id);
    return { client, edit(make: (current: EditorState) => Transaction) { const tr = make(state); state = state.apply(tr); client.capture(tr); } };
  });
  members[0]!.edit(first);
  members[1]!.edit(second);
  authority.submit(members[0]!.client.submission()!);
  const result = authority.submit(members[1]!.client.submission()!);
  return { result, doc: authority.doc };
}

/** @param state - State. @returns Transaction wrapping the last paragraph in a blockquote. */
const wrapLast = (state: EditorState) => {
  const last = state.doc.lastChild!, at = state.doc.content.size - last.nodeSize;
  return state.tr.wrap(state.doc.resolve(at + 1).blockRange()!, [{ type: schema.nodes.blockquote! }]);
};

/** @param state - State. @returns Transaction typing at the end of the last paragraph. */
const typeAtEnd = (state: EditorState) => state.tr.insertText("!", state.doc.content.size - 1);

/** @param state - State. @returns Transaction adding a cell at the end of the table's first row. */
const addCell = (state: EditorState) => state.tr.insert(state.doc.child(0).child(0).nodeSize, schema.node("cell", null, [p("")]));

/** @param state - State. @returns Transaction deleting the table's first row. */
const deleteRow = (state: EditorState) => state.tr.delete(1, 1 + state.doc.child(0).child(0).nodeSize);

// An inserted container boundary sits on the side of identical boundaries that keeps it outside the nodes it wraps (proposal 5.1).
describe("inserted boundaries next to identical ones", () => {
  it("closes a wrapper after the wrapped paragraph's close, not inside it", () => {
    const doc = schema.node("doc", null, [p("one"), p("two")]);
    const state = EditorState.create({ doc });
    const tr = wrapLast(state);
    // The paragraph "two" spans 5..10; its close is at 9, so the wrapper's close goes at 10.
    expect(inserts(diffDocuments(schema, doc, tr.doc, hintsOf(tr)))).toEqual([{ at: 5, kinds: "o:blockquote" }, { at: 10, kinds: "x" }]);
    expect(inserts(diffDocuments(schema, doc, tr.doc))).toEqual([{ at: 5, kinds: "o:blockquote" }, { at: 10, kinds: "x" }]);
  });

  it("keeps typing at the end of a paragraph inside it while another user wraps the paragraph, in either order", () => {
    const doc = schema.node("doc", null, [p("one"), p("two")]);
    for (const [first, second] of [[wrapLast, typeAtEnd], [typeAtEnd, wrapLast]] as const) {
      const { result, doc: shared } = race(doc, first, second);
      expect(result.rejected).toBeUndefined();
      expect(shared.lastChild!.type.name).toBe("blockquote");
      expect(shared.lastChild!.textContent).toBe("two!");
    }
  });

  it("inserts a cell added at the end of a row as one whole node", () => {
    for (const text of ["a", ""]) {
      const doc = schema.node("doc", null, [schema.node("table", null, [row(text)]), p("after")]);
      const tr = EditorState.create({ doc }).tr.insert(doc.child(0).child(0).nodeSize, schema.node("cell", null, [p("")]));
      for (const delta of [diffDocuments(schema, doc, tr.doc, hintsOf(tr)), diffDocuments(schema, doc, tr.doc)]) {
        expect(inserts(delta).map((insert) => insert.kinds)).toEqual(["o:cell o:paragraph x x"]);
      }
    }
  });

  it("removes a cell added to a row another user deletes with the row, in either order", () => {
    const doc = schema.node("doc", null, [schema.node("table", null, [row(""), row("b")]), p("after")]);
    for (const [first, second] of [[deleteRow, addCell], [addCell, deleteRow]] as const) {
      const { result, doc: shared } = race(doc, first, second);
      expect(result.rejected).toBeUndefined();
      expect(shared.child(0).childCount).toBe(1);
      expect(shared.child(0).textContent).toBe("b");
    }
  });

  it("folds an inserted cell that an edit script cut around a kept close back into one node", () => {
    // Before: the end of a cell (paragraph close, cell close). After: a new empty cell follows it.
    const a = ["x", "x"], b = ["x", "o:cell", "o:paragraph", "x", "x", "x"];
    const cut = [
      { kind: "equal", a: 0, b: 0, length: 1 },
      { kind: "insert", b: 1, length: 2 },
      { kind: "equal", a: 1, b: 3, length: 1 },
      { kind: "insert", b: 4, length: 2 }
    ] as const;
    expect(slideSegments(cut, { a, b })).toEqual([
      { kind: "equal", a: 0, b: 0, length: 1 },
      { kind: "insert", b: 1, length: 4 },
      { kind: "equal", a: 1, b: 5, length: 1 }
    ]);
  });
});
