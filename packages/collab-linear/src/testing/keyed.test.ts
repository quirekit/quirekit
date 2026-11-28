import { Schema, type AttributeSpec, type Node } from "@quirekit/pm-model";
import { EditorState, type Transaction } from "@quirekit/pm-state";
import { describe, expect, it } from "vitest";
import { Authority } from "../authority/authority";
import type { AuthorityOptions } from "../authority/types";
import { LinearClient } from "../client/client";

const declared = (keyed: Readonly<Record<string, string>>, value: unknown): AttributeSpec => ({ default: value, collab: { keyed } } as AttributeSpec);
const schema = new Schema({
  nodes: {
    doc: {
      content: "paragraph+",
      attrs: {
        // Items keyed by "key", their notes keyed by "id".
        registry: declared({ items: "key", "items/*/notes": "id" }, { items: [] }),
        // Declared without keyed arrays: lists are written whole.
        plain: declared({}, { list: [] }),
        // Undeclared: arrays of records with unique ids are still inferred.
        legacy: { default: { list: [] } }
      }
    },
    paragraph: { content: "text*" },
    text: {}
  }
});

const base = schema.node("doc", {
  registry: { items: [{ key: "a", title: "甲", notes: [{ id: "n1", text: "一" }] }, { key: "b", title: "乙", notes: [] }] },
  plain: { list: [{ id: "x", v: 1 }, { id: "y", v: 1 }] },
  legacy: { list: [{ id: "x", v: 1 }, { id: "y", v: 1 }] }
}, [schema.node("paragraph", null, [schema.text("正文")])]);

/**
 * Creates a client on a bare state.
 *
 * @param doc - Initial document.
 * @param id - Client id.
 * @returns Client, state and an edit helper.
 */
function member(doc: Node, id: string) {
  let state = EditorState.create({ doc });
  const client = new LinearClient({ getState: () => state, dispatch: (tr) => { state = state.apply(tr); } }, id);
  return { client, state: () => state, edit(make: (current: EditorState) => Transaction) { const tr = make(state); state = state.apply(tr); client.capture(tr); } };
}

/**
 * Runs two concurrent writes of document attributes and returns the result.
 *
 * @param mine - First member's write.
 * @param theirs - Second member's write.
 * @returns Document attributes on the server, with every member equal to it.
 */
function concurrently(mine: (attrs: Record<string, any>) => Record<string, unknown>, theirs: (attrs: Record<string, any>) => Record<string, unknown>, options: AuthorityOptions = {}): Record<string, any> {
  const authority = new Authority(schema, base, options);
  const a = member(base, "a"), b = member(base, "b");
  const write = (change: typeof mine) => (state: EditorState) => {
    let tr = state.tr;
    for (const [name, value] of Object.entries(change(state.doc.attrs))) tr = tr.setDocAttribute(name, value);
    return tr;
  };
  a.edit(write(mine));
  b.edit(write(theirs));
  for (const who of [a, b, a]) {
    const submission = who.client.submission();
    const result = submission === null ? undefined : authority.submit(submission);
    expect(result?.rejected).toBeUndefined();
    who.client.receive(authority.since(who.client.stats.version), result, () => ({ doc: authority.doc, version: authority.version }));
  }
  for (const who of [a, b]) expect(who.state().doc.attrs).toEqual(authority.doc.attrs);
  return authority.doc.attrs;
}

describe("keyed arrays declared by the schema (proposal 5.6)", () => {
  it("merges edits of different entries of a declared array, keyed by the declared field", () => {
    const attrs = concurrently(
      (current) => ({ registry: { items: current.registry.items.map((item: any) => item.key === "a" ? { ...item, title: "甲改" } : item) } }),
      (current) => ({ registry: { items: [...current.registry.items.map((item: any) => item.key === "b" ? { ...item, title: "乙改" } : item), { key: "c", title: "丙", notes: [] }] } })
    );
    expect(attrs.registry.items.map((item: any) => `${item.key}:${item.title}`)).toEqual(["a:甲改", "b:乙改", "c:丙"]);
  });

  it("merges edits inside a nested declared array", () => {
    const attrs = concurrently(
      (current) => ({ registry: { items: current.registry.items.map((item: any) => item.key === "a" ? { ...item, notes: [...item.notes, { id: "n2", text: "二" }] } : item) } }),
      (current) => ({ registry: { items: current.registry.items.map((item: any) => item.key === "a" ? { ...item, notes: item.notes.map((note: any) => ({ ...note, text: "一改" })) } : item) } })
    );
    expect(attrs.registry.items[0].notes).toEqual([{ id: "n1", text: "一改" }, { id: "n2", text: "二" }]);
  });

  it("writes an undeclared array of a declared attribute whole, the later write winning", () => {
    const attrs = concurrently(
      (current) => ({ plain: { list: current.plain.list.map((entry: any) => entry.id === "x" ? { ...entry, v: 2 } : entry) } }),
      (current) => ({ plain: { list: current.plain.list.map((entry: any) => entry.id === "y" ? { ...entry, v: 3 } : entry) } })
    );
    expect(attrs.plain.list).toEqual([{ id: "x", v: 1 }, { id: "y", v: 3 }]);
  });

  it("still infers keyed arrays of an undeclared attribute when the host merges undeclared attributes", () => {
    const attrs = concurrently(
      (current) => ({ legacy: { list: current.legacy.list.map((entry: any) => entry.id === "x" ? { ...entry, v: 2 } : entry) } }),
      (current) => ({ legacy: { list: current.legacy.list.map((entry: any) => entry.id === "y" ? { ...entry, v: 3 } : entry) } }),
      { undeclaredRoots: "merge" }
    );
    expect(attrs.legacy.list).toEqual([{ id: "x", v: 2 }, { id: "y", v: 3 }]);
  });
});
