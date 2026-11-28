import { Schema, type Node } from "@quirekit/pm-model";
import { EditorState, type Transaction } from "@quirekit/pm-state";
import { describe, expect, it } from "vitest";
import { Authority } from "../authority/authority";
import { LinearClient } from "../client/client";

const schema = new Schema({
  nodes: {
    doc: { content: "(block | section)+" },
    section: { content: "block+" },
    paragraph: { group: "block", content: "text*" },
    rule: { group: "block" },
    blockquote: { group: "block", content: "block+" },
    text: {}
  }
});

const p = (text: string) => schema.node("paragraph", null, [schema.text(text)]);

/**
 * Two members edit one document from the same version, in both arrival orders.
 *
 * @param doc - Starting document.
 * @param edits - The two edits.
 * @returns For each order, the later submission's rejection reason and the authority document.
 */
function bothOrders(doc: Node, edits: readonly [(state: EditorState) => Transaction, (state: EditorState) => Transaction]) {
  return [[0, 1], [1, 0]].map(([first, second]) => {
    const authority = new Authority(schema, doc);
    const clients = edits.map((edit, index) => {
      let state = EditorState.create({ doc });
      const client = new LinearClient({ getState: () => state, dispatch: (tr) => { state = state.apply(tr); } }, `m${index}`);
      const tr = edit(state);
      state = state.apply(tr);
      client.capture(tr);
      return client;
    });
    expect(authority.submit(clients[first!]!.submission()!).rejected).toBeUndefined();
    const result = authority.submit(clients[second!]!.submission()!);
    authority.doc.check();
    return { reason: result.rejected?.reason, doc: authority.doc, first: first! };
  });
}

// Combinations proposal 5.3 registers as L9: the later change is refused with `schema`, the earlier one stands.
describe("L9 combinations added by D6", () => {
  it("refuses a block inserted between two paragraphs another user joins, and the join after it", () => {
    const doc = schema.node("doc", null, [p("one"), p("two")]);
    const join = (state: EditorState) => state.tr.join(5);
    const rule = (state: EditorState) => state.tr.insert(5, schema.node("rule"));
    for (const { reason, doc: shared, first } of bothOrders(doc, [join, rule])) {
      expect(reason).toMatch(/^schema:/u);
      expect(shared.childCount).toBe(first === 0 ? 1 : 3);
    }
  });

  it("refuses the later of two deletions that together would empty a container", () => {
    const doc = schema.node("doc", null, [schema.node("blockquote", null, [p("one"), p("two")])]);
    const first = (state: EditorState) => state.tr.delete(1, 6);
    const second = (state: EditorState) => state.tr.delete(6, 11);
    for (const { reason, doc: shared, first: earlier } of bothOrders(doc, [first, second])) {
      expect(reason).toMatch(/^schema:/u);
      expect(shared.firstChild!.textContent).toBe(earlier === 0 ? "two" : "one");
    }
  });

  it("refuses wrapping paragraphs while another user splits their section between them, and the split after it", () => {
    const doc = schema.node("doc", null, [schema.node("section", null, [p("one"), p("two"), p("three")])]);
    // Wrap "two" and "three" in a blockquote; split the section before "three".
    const wrap = (state: EditorState) => state.tr.wrap(state.doc.resolve(7).blockRange(state.doc.resolve(18))!, [{ type: schema.nodes.blockquote! }]);
    const split = (state: EditorState) => state.tr.split(11, 1);
    for (const { reason, doc: shared, first } of bothOrders(doc, [wrap, split])) {
      expect(reason).toMatch(/^schema:/u);
      expect(shared.childCount).toBe(first === 0 ? 1 : 2);
    }
  });
});
