import { Schema, type Node } from "@quirekit/pm-model";
import { EditorState, type Transaction } from "@quirekit/pm-state";
import { describe, expect, it } from "vitest";
import { Authority } from "../authority/authority";
import { LinearClient } from "../client/client";

const schema = new Schema({
  nodes: { doc: { content: "paragraph+" }, paragraph: { content: "text*" }, text: {} },
  marks: { bold: {} }
});

/** A client on a bare editor state with a controlled clock. */
interface Typist {
  /** Client. */
  readonly client: LinearClient;
  /** Current state. */
  state(): EditorState;
  /**
   * Applies and captures a local transaction.
   *
   * @param make - Builds the transaction.
   */
  edit(make: (state: EditorState) => Transaction): void;
  /**
   * Moves the clock forward.
   *
   * @param ms - Milliseconds.
   */
  wait(ms: number): void;
}

/**
 * Creates a client on a bare state.
 *
 * @param doc - Initial document.
 * @param id - Client id.
 * @returns Client access.
 */
function typist(doc: Node, id: string): Typist {
  let state = EditorState.create({ doc });
  let now = 0;
  const client = new LinearClient({ getState: () => state, dispatch: (tr) => { state = state.apply(tr); }, now: () => now }, id);
  return {
    client,
    state: () => state,
    edit(make) { const tr = make(state); state = state.apply(tr); client.capture(tr); },
    wait(ms) { now += ms; }
  };
}

const two = (): Node => schema.node("doc", null, [schema.node("paragraph", null, [schema.text("one")]), schema.node("paragraph", null, [schema.text("two")])]);
const typeAt = (pos: number, text: string) => (state: EditorState) => state.tr.insertText(text, pos);

describe("consecutive typing merges into one change (R18)", () => {
  it("merges typing and deleting in one paragraph", () => {
    const a = typist(two(), "a");
    for (const [index, char] of [..."abc"].entries()) { a.edit(typeAt(4 + index, char)); a.wait(200); }
    a.edit((state) => state.tr.delete(6, 7));
    expect(a.client.stats.pending).toBe(1);
    expect(a.state().doc.firstChild!.textContent).toBe("oneab");
  });

  it("keeps typing in another paragraph, after a pause, after sending, or with formatting apart", () => {
    const a = typist(two(), "a");
    a.edit(typeAt(4, "a"));
    a.edit(typeAt(10, "b"));
    expect(a.client.stats.pending).toBe(2);
    a.wait(1500);
    a.edit(typeAt(11, "c"));
    expect(a.client.stats.pending).toBe(3);
    a.client.submission();
    a.edit(typeAt(12, "d"));
    expect(a.client.stats.pending).toBe(4);
    a.edit((state) => state.tr.addMark(10, 12, schema.marks.bold!.create()));
    expect(a.client.stats.pending).toBe(5);
  });

  it("converges with a collaborator after merging", () => {
    const base = two();
    const authority = new Authority(schema, base);
    const a = typist(base, "a"), b = typist(base, "b");
    for (const [index, char] of [..."xyz"].entries()) a.edit(typeAt(4 + index, char));
    b.edit(typeAt(1, "B"));
    expect(a.client.stats.pending).toBe(1);
    for (const member of [b, a, b]) {
      const submission = member.client.submission();
      const result = submission === null ? undefined : authority.submit(submission);
      member.client.receive(authority.since(member.client.stats.version), result, () => ({ doc: authority.doc, version: authority.version }));
    }
    expect(authority.doc.firstChild!.textContent).toBe("Bonexyz");
    for (const member of [a, b]) expect(member.state().doc.eq(authority.doc)).toBe(true);
  });
});
