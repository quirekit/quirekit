import { Schema, type AttributeSpec, type Node } from "@quirekit/pm-model";
import { EditorState, type Transaction } from "@quirekit/pm-state";
import { describe, expect, it } from "vitest";
import { Authority } from "../authority/authority";
import { checkedObjects } from "../authority/checked";
import type { SubmitResult } from "../authority/types";
import { LinearClient } from "../client/client";

const schema = new Schema({
  nodes: {
    // Entries are checked one by one, so the attribute itself merges entry by entry.
    doc: { content: "block+", attrs: { maps: { default: {}, collab: { strategy: "merge" } } as Record<string, AttributeSpec> } },
    paragraph: { group: "block", content: "text*" },
    board: { group: "block", atom: true, attrs: { id: { default: null }, data: { default: null }, version: { default: 1 } } },
    text: {}
  }
});
const rules = { validators: [checkedObjects([{ node: "board", id: "id", data: ["data"], version: "version" }, { root: "maps", version: "version" }])] };

/**
 * Creates a client on a bare state.
 *
 * @param doc - Initial document.
 * @param id - Client id.
 * @param version - Authority version of the document.
 * @returns Client, state and an edit helper.
 */
function member(doc: Node, id: string, version = 0) {
  let state = EditorState.create({ doc });
  const client = new LinearClient({ getState: () => state, dispatch: (tr) => { state = state.apply(tr); } }, id, version);
  return { client, state: () => state, edit(make: (current: EditorState) => Transaction) { const tr = make(state); state = state.apply(tr); client.capture(tr); } };
}

/** Writes new board data, setting the version to the one seen plus one. */
const drawBoard = (shapes: number) => (state: EditorState) => {
  const board = state.doc.child(1);
  return state.tr.setNodeMarkup(state.doc.child(0).nodeSize, null, { ...board.attrs, data: { shapes }, version: (board.attrs.version as number) + 1 });
};
/** Writes one map entry, setting its version to the one seen plus one. */
const drawMap = (id: string, title: string) => (state: EditorState) => {
  const maps = state.doc.attrs.maps as Record<string, { title: string; version: number }>;
  return state.tr.setDocAttribute("maps", { ...maps, [id]: { title, version: (maps[id]?.version ?? 0) + 1 } });
};

const base = schema.node("doc", { maps: { m1: { title: "一", version: 1 }, m2: { title: "二", version: 1 } } }, [
  schema.node("paragraph", null, [schema.text("前")]),
  schema.node("board", { id: "b1", data: { shapes: 0 }, version: 1 })
]);

/**
 * Submits a member's work and integrates the result.
 *
 * @param authority - Authority.
 * @param who - Member.
 * @returns Outcome.
 */
function publish(authority: Authority, who: ReturnType<typeof member>): SubmitResult | undefined {
  const submission = who.client.submission();
  const result = submission === null ? undefined : authority.submit(submission);
  who.client.receive(authority.since(who.client.stats.version), result, () => ({ doc: authority.doc, version: authority.version }));
  return result;
}

describe("objects checked by version (proposal 5.6)", () => {
  for (const secondFirst of [false, true]) {
    it(`refuses the later of two writes from the same version (${secondFirst ? "second member first" : "first member first"})`, () => {
      const authority = new Authority(schema, base, rules);
      const a = member(base, "a"), b = member(base, "b");
      a.edit(drawBoard(1));
      b.edit(drawBoard(2));
      const [first, second] = secondFirst ? [b, a] : [a, b];
      expect(publish(authority, first)?.rejected).toBeUndefined();
      expect(publish(authority, second)?.rejected?.reason).toBe("stale-object");
      publish(authority, first);
      expect(authority.doc.child(1).attrs).toMatchObject({ data: { shapes: secondFirst ? 2 : 1 }, version: 2 });
      for (const who of [a, b]) expect(who.state().doc.child(1).attrs).toMatchObject({ version: 2 });
    });
  }

  it("accepts consecutive writes of one member and refuses a write without a version step", () => {
    const authority = new Authority(schema, base, rules);
    const a = member(base, "a");
    a.edit(drawBoard(1));
    a.edit(drawBoard(2));
    expect(publish(authority, a)?.rejected).toBeUndefined();
    expect(authority.doc.child(1).attrs.version).toBe(3);
    a.edit((state) => state.tr.setNodeMarkup(state.doc.child(0).nodeSize, null, { ...state.doc.child(1).attrs, data: { shapes: 9 } }));
    expect(publish(authority, a)?.rejected?.reason).toBe("stale-object");
  });

  it("checks entries of a document attribute one by one", () => {
    const authority = new Authority(schema, base, rules);
    const a = member(base, "a"), b = member(base, "b");
    a.edit(drawMap("m1", "甲"));
    b.edit(drawMap("m2", "乙"));
    expect(publish(authority, a)?.rejected).toBeUndefined();
    expect(publish(authority, b)?.rejected).toBeUndefined();
    const c = member(authority.doc, "c", authority.version), d = member(authority.doc, "d", authority.version);
    c.edit(drawMap("m1", "丙"));
    d.edit(drawMap("m1", "丁"));
    expect(publish(authority, c)?.rejected).toBeUndefined();
    expect(publish(authority, d)?.rejected?.reason).toBe("stale-object");
    expect(authority.doc.attrs.maps).toMatchObject({ m1: { title: "丙", version: 3 }, m2: { title: "乙", version: 2 } });
  });

  it("checks only the declared part of an attribute, versioned at whichever path holds a number", () => {
    const picture = new Schema({ nodes: {
      doc: { content: "block+" }, paragraph: { group: "block", content: "text*" }, text: {},
      pic: { group: "block", atom: true, attrs: { id: { default: null }, drawing: { default: null } } }
    } });
    const doc = picture.node("doc", null, [
      picture.node("pic", { id: "p1", drawing: { crop: 0, source: { data: { revision: 1, title: "一" } } } }),
      picture.node("pic", { id: "p2", drawing: { crop: 0, source: { data: { document: { revision: 1 }, title: "二" } } } }),
      picture.node("pic", { id: "p3", drawing: { crop: 0, source: { data: { title: "无版本" } } } })
    ]);
    const options = { validators: [checkedObjects([{ node: "pic", id: "id", data: ["drawing/source"], version: ["drawing/source/data/revision", "drawing/source/data/document/revision"] }])] };
    /** @param index - Picture index. @param change - New drawing from the current one. @returns Edit. */
    const write = (index: number, change: (drawing: any) => unknown) => (state: EditorState) => {
      let pos = 0;
      for (let i = 0; i < index; i++) pos += state.doc.child(i).nodeSize;
      return state.tr.setNodeMarkup(pos, null, { ...state.doc.child(index).attrs, drawing: change(state.doc.child(index).attrs.drawing) });
    };
    const save = (title: string) => (drawing: any) => {
      const data = drawing.source.data;
      const next = data.document === undefined ? { ...data, title, revision: data.revision + 1 } : { ...data, title, document: { revision: data.document.revision + 1 } };
      return { ...drawing, source: { data: next } };
    };
    for (const index of [0, 1]) {
      const authority = new Authority(picture, doc, options);
      const a = member(doc, "a"), b = member(doc, "b");
      a.edit(write(index, save("甲")));
      b.edit(write(index, save("乙")));
      expect(publish(authority, a)?.rejected).toBeUndefined();
      expect(publish(authority, b)?.rejected?.reason).toBe("stale-object");
    }
    // A crop beside a save merges, and an object without a version is not checked.
    const authority = new Authority(picture, doc, options);
    const a = member(doc, "a"), b = member(doc, "b");
    a.edit(write(0, save("甲")));
    b.edit(write(0, (drawing) => ({ ...drawing, crop: 5 })));
    b.edit(write(2, (drawing) => ({ ...drawing, source: { data: { title: "改" } } })));
    expect(publish(authority, a)?.rejected).toBeUndefined();
    expect(publish(authority, b)?.rejected).toBeUndefined();
    expect(authority.doc.child(0).attrs.drawing).toMatchObject({ crop: 5, source: { data: { title: "甲", revision: 2 } } });
  });
});
