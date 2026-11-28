import { Schema, type Node } from "@quirekit/pm-model";
import { Plugin } from "@quirekit/pm-state";
import { describe, expect, it } from "vitest";
import { Authority } from "../authority/authority";
import { applyToDocument } from "../delta/window";

const schema = new Schema({
  nodes: {
    doc: { content: "block+", attrs: { counter: { default: 0, validate: "number" } } },
    paragraph: { group: "block", content: "inline*", attrs: { level: { default: 0, validate: "number" } } },
    text: { group: "inline" }
  }
});

/**
 * Builds a document of paragraphs.
 *
 * @param texts - Paragraph texts.
 * @returns Document.
 */
function documentOf(...texts: string[]): Node {
  return schema.node("doc", null, texts.map((text) => schema.node("paragraph", null, text === "" ? [] : [schema.text(text)])));
}

/**
 * Tells whether a document passes the schema.
 *
 * @param doc - Document.
 * @returns Error message, or null when valid.
 */
function checkError(doc: Node): string | null {
  try { doc.check(); return null; } catch (error) { return error instanceof Error ? error.message : String(error); }
}

describe("every accepted version passes the schema", () => {
  it("rejects numbers that JSON cannot carry", () => {
    const base = documentOf("one");
    const authority = new Authority(schema, base);
    for (const value of [Number.NaN, Number.POSITIVE_INFINITY]) {
      const patch = authority.submit({ client: "a", version: 0, changes: [{ seq: 0, delta: { ops: [{ retain: 1, patch: { "a:level": value } }] } }] });
      expect(patch.rejected).toEqual({ seq: 0, reason: "non-finite-number" });
      const root = authority.submit({ client: "b", version: 0, changes: [{ seq: 0, delta: { ops: [], root: { "a:counter": value } } }] });
      expect(root.rejected).toEqual({ seq: 0, reason: "non-finite-number" });
    }
    expect(authority.version).toBe(0);
  });

  it("rejects a document attribute of the wrong type", () => {
    const base = documentOf("one");
    expect(() => applyToDocument(schema, base, { ops: [], root: { "a:counter": "bad" } })).toThrow();
    const authority = new Authority(schema, base);
    const result = authority.submit({ client: "a", version: 0, changes: [{ seq: 0, delta: { ops: [], root: { "a:counter": "bad" } } }] });
    expect(result.rejected?.seq).toBe(0);
    expect(authority.version).toBe(0);
    expect(checkError(authority.doc)).toBeNull();
  });

  it("rejects a plugin follow-up that writes an invalid document attribute", () => {
    const base = documentOf("one");
    const plugin = new Plugin({
      appendTransaction: (transactions, _old, state) => transactions.some((tr) => tr.docChanged) && state.doc.attrs.counter === 0
        ? state.tr.setDocAttribute("counter", "bad")
        : null
    });
    const authority = new Authority(schema, base, { plugins: [plugin] });
    const after = documentOf("one!");
    const result = authority.submit({ client: "a", version: 0, changes: [{ seq: 0, delta: { ops: [{ retain: 4 }, { insert: [{ k: "c", c: "!", a: {} }] }] } }] });
    expect(after.textContent).toBe("one!");
    expect(result.rejected?.seq).toBe(0);
    expect(checkError(authority.doc)).toBeNull();
  });

  it("rejects a repair that writes an invalid node attribute", () => {
    const base = documentOf("one");
    const authority = new Authority(schema, base, {
      validators: [(doc) => doc.textContent.includes("!") ? "no bangs" : null],
      repairers: [(doc) => doc.type.create(doc.attrs, doc.content.replaceChild(0, doc.firstChild!.type.create({ level: "bad" }, doc.firstChild!.content)))]
    });
    const result = authority.submit({ client: "a", version: 0, changes: [{ seq: 0, delta: { ops: [{ retain: 4 }, { insert: [{ k: "c", c: "!", a: {} }] }] } }] });
    expect(result.rejected?.seq).toBe(0);
    expect(checkError(authority.doc)).toBeNull();
  });

  it("still accepts a valid document attribute", () => {
    const authority = new Authority(schema, documentOf("one"));
    const result = authority.submit({ client: "a", version: 0, changes: [{ seq: 0, delta: { ops: [], root: { "a:counter": 3 } } }] });
    expect(result.accepted).toEqual([0]);
    expect(authority.doc.attrs.counter).toBe(3);
    expect(checkError(authority.doc)).toBeNull();
  });
});
