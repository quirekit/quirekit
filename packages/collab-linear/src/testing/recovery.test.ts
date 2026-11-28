import { Schema } from "@quirekit/pm-model";
import { EditorState, type Transaction } from "@quirekit/pm-state";
import { describe, expect, it } from "vitest";
import { Authority } from "../authority/authority";
import { LinearClient } from "../client/client";
import type { RecoveryBranch } from "../client/types";

const schema = new Schema({ nodes: { doc: { content: "paragraph+" }, paragraph: { content: "text*" }, text: {} } });
const base = schema.node("doc", null, [schema.node("paragraph", null, [schema.text("one")]), schema.node("paragraph", null, [schema.text("two")])]);

/**
 * Creates a client that records its recovery branches.
 *
 * @returns Client, branches and an edit helper.
 */
function recording() {
  let state = EditorState.create({ doc: base });
  let now = 0;
  const branches: RecoveryBranch[] = [];
  const client = new LinearClient({ getState: () => state, dispatch: (tr) => { state = state.apply(tr); }, recover: (branch) => branches.push(branch), now: () => (now += 2000) }, "a");
  return { client, branches, state: () => state, edit(make: (current: EditorState) => Transaction) { const tr = make(state); state = state.apply(tr); client.capture(tr); } };
}

describe("recovery branches (proposal 7, invariant 5)", () => {
  it("keeps the local document of a rejection with its reason, and only the rejected change goes", () => {
    const authority = new Authority(schema, base, { validators: [(doc) => doc.textContent.includes("!") ? "rule:no-bang" : null] });
    const a = recording();
    a.edit((state) => state.tr.insertText("!", 4));
    a.edit((state) => state.tr.insertText("x", 10));
    const submission = a.client.submission()!;
    a.client.receive(authority.since(0), authority.submit(submission), () => ({ doc: authority.doc, version: authority.version }));
    expect(a.branches).toEqual([{ cause: "rejected", doc: expect.anything(), changes: 1, reason: "rule:no-bang" }]);
    expect(a.branches[0]!.doc.textContent).toBe("one!twox");
    expect(a.state().doc.textContent).toBe("onetwox");
  });

  it("keeps the local document of a reset that drops work", () => {
    const a = recording();
    a.edit((state) => state.tr.insertText("x", 4));
    a.client.adopt({ doc: base, version: 0 });
    expect(a.branches.map((branch) => [branch.cause, branch.changes, branch.doc.textContent])).toEqual([["reset", 1, "onextwo"]]);
  });
});
