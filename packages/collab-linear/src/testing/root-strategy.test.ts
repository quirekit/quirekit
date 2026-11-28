import { Schema, type AttributeSpec, type Node } from "@quirekit/pm-model";
import { EditorState, type Transaction } from "@quirekit/pm-state";
import { describe, expect, it } from "vitest";
import { Authority } from "../authority/authority";
import type { AuthorityOptions, SubmitResult } from "../authority/types";
import { LinearClient } from "../client/client";
import { declareKeyed } from "../tokens/retype";
import { declareRootStrategy, undeclaredRootAttributes } from "../tokens/root";

const spec = (value: unknown, collab?: Readonly<Record<string, unknown>>): AttributeSpec => ({ default: value, ...(collab === undefined ? {} : { collab }) } as AttributeSpec);
const schema = new Schema({
  nodes: {
    doc: {
      content: "paragraph+",
      attrs: {
        // Nothing declares it: the default strategy applies.
        settings: spec({ a: 1, b: 1 }),
        // Declared on the spec as one object.
        protection: spec({ mode: "none", hash: null }, { strategy: "checked" }),
        // Declared merge through the registry, as a feature's rules do.
        flags: spec({ a: false, b: false }),
        // A map of charts, each with rows keyed by id.
        charts: spec({})
      }
    },
    paragraph: { content: "text*" },
    text: {}
  }
});
declareRootStrategy(schema, "flags", "merge");
declareKeyed(schema, "charts", { "*/rows": "id" });

const base = schema.node("doc", {
  settings: { a: 1, b: 1 },
  protection: { mode: "none", hash: null },
  flags: { a: false, b: false },
  charts: { c1: { rows: [{ id: "r1", v: 1 }] } }
}, [schema.node("paragraph", null, [schema.text("正文")])]);

/**
 * Creates a client on a bare state.
 *
 * @param doc - Initial document.
 * @param id - Client id.
 * @returns Client and an edit helper.
 */
function member(doc: Node, id: string) {
  let state = EditorState.create({ doc });
  const client = new LinearClient({ getState: () => state, dispatch: (tr) => { state = state.apply(tr); } }, id);
  return { client, edit(make: (current: EditorState) => Transaction) { const tr = make(state); state = state.apply(tr); client.capture(tr); } };
}

/**
 * Submits a member's pending change and lets it catch up.
 *
 * @param authority - Authority.
 * @param who - Member.
 * @returns Submission result.
 */
function publish(authority: Authority, who: ReturnType<typeof member>): SubmitResult | undefined {
  const submission = who.client.submission();
  const result = submission === null ? undefined : authority.submit(submission);
  who.client.receive(authority.since(who.client.stats.version), result, () => ({ doc: authority.doc, version: authority.version }));
  return result;
}

/**
 * Two members write one document attribute from the same version.
 *
 * @param name - Attribute.
 * @param mine - First member's value from the current one.
 * @param theirs - Second member's value from the current one.
 * @param options - Authority options.
 * @returns Both results and the authority.
 */
function concurrent(name: string, mine: (value: any) => unknown, theirs: (value: any) => unknown, options: AuthorityOptions = {}) {
  const authority = new Authority(schema, base, options);
  const a = member(base, "a"), b = member(base, "b");
  a.edit((state) => state.tr.setDocAttribute(name, mine(state.doc.attrs[name])));
  b.edit((state) => state.tr.setDocAttribute(name, theirs(state.doc.attrs[name])));
  return { first: publish(authority, a), second: publish(authority, b), authority, a, b };
}

describe("document attribute strategies (proposal 5.6)", () => {
  it("refuses the later of two concurrent writes of an undeclared attribute", () => {
    const { first, second, authority } = concurrent("settings", (value) => ({ ...value, a: 2 }), (value) => ({ ...value, b: 3 }));
    expect(first?.rejected).toBeUndefined();
    expect(second?.rejected?.reason).toBe("stale-object:settings");
    expect(authority.doc.attrs.settings).toEqual({ a: 2, b: 1 });
  });

  it("refuses concurrent writes of an attribute declared checked, whatever fields they touch", () => {
    const { second, authority } = concurrent("protection", () => ({ mode: "readOnly", hash: "A" }), () => ({ mode: "comments", hash: "B" }));
    expect(second?.rejected?.reason).toBe("stale-object:protection");
    expect(authority.doc.attrs.protection).toEqual({ mode: "readOnly", hash: "A" });
  });

  it("accepts a write made after seeing the earlier one", () => {
    const { authority, b } = concurrent("settings", (value) => ({ ...value, a: 2 }), (value) => value);
    b.edit((state) => state.tr.setDocAttribute("settings", { ...state.doc.attrs.settings, b: 3 }));
    expect(publish(authority, b)?.rejected).toBeUndefined();
    expect(authority.doc.attrs.settings).toEqual({ a: 2, b: 3 });
  });

  it("merges fields of an attribute declared merge", () => {
    const { second, authority } = concurrent("flags", (value) => ({ ...value, a: true }), (value) => ({ ...value, b: true }));
    expect(second?.rejected).toBeUndefined();
    expect(authority.doc.attrs.flags).toEqual({ a: true, b: true });
  });

  it("lets a host merge undeclared attributes instead", () => {
    const { second, authority } = concurrent("settings", (value) => ({ ...value, a: 2 }), (value) => ({ ...value, b: 3 }), { undeclaredRoots: "merge" });
    expect(second?.rejected).toBeUndefined();
    expect(authority.doc.attrs.settings).toEqual({ a: 2, b: 3 });
  });

  it("merges entries of keyed arrays inside a map by a wildcard declaration", () => {
    const add = (id: string) => (value: any) => ({ ...value, c1: { rows: [...value.c1.rows, { id, v: 1 }] } });
    const { second, authority } = concurrent("charts", add("r2"), add("r3"));
    expect(second?.rejected).toBeUndefined();
    expect(authority.doc.attrs.charts.c1.rows.map((row: { id: string }) => row.id)).toEqual(["r1", "r2", "r3"]);
  });

  it("withdraws an unsent write of a checked attribute when catching up shows someone else wrote it", () => {
    const authority = new Authority(schema, base);
    const withdrew: string[] = [], branches: unknown[] = [];
    let state = EditorState.create({ doc: base });
    const late = new LinearClient({ getState: () => state, dispatch: (tr) => { state = state.apply(tr); }, recover: (branch) => branches.push(branch), withdrew: (reason) => withdrew.push(reason) }, "late");
    const tr = state.tr.setDocAttribute("protection", { mode: "comments", hash: "B" });
    state = state.apply(tr);
    late.capture(tr);
    const first = member(base, "first");
    first.edit((current) => current.tr.setDocAttribute("protection", { mode: "readOnly", hash: "A" }));
    publish(authority, first);
    // Reconnecting: the entries arrive before the unsent change is submitted, so the server would see no concurrency.
    late.receive(authority.since(0), undefined, () => ({ doc: authority.doc, version: authority.version }));
    expect(withdrew).toEqual(["stale-object:protection"]);
    expect(branches).toHaveLength(1);
    expect(late.stats.pending).toBe(0);
    expect(state.doc.attrs.protection).toEqual({ mode: "readOnly", hash: "A" });
  });

  it("keeps an unsent write of a merged attribute when catching up", () => {
    const authority = new Authority(schema, base);
    let state = EditorState.create({ doc: base });
    const late = new LinearClient({ getState: () => state, dispatch: (tr) => { state = state.apply(tr); } }, "late");
    const tr = state.tr.setDocAttribute("flags", { a: true, b: false });
    state = state.apply(tr);
    late.capture(tr);
    const first = member(base, "first");
    first.edit((current) => current.tr.setDocAttribute("flags", { a: false, b: true }));
    publish(authority, first);
    late.receive(authority.since(0), undefined, () => ({ doc: authority.doc, version: authority.version }));
    expect(late.stats.pending).toBe(1);
    expect(state.doc.attrs.flags).toEqual({ a: true, b: true });
  });

  it("lists the attributes nothing declares", () => {
    expect(undeclaredRootAttributes(schema)).toEqual(["settings"]);
  });
});
