import { Schema, type Node } from "@quirekit/pm-model";
import { EditorState } from "@quirekit/pm-state";
import { describe, expect, it } from "vitest";
import { Authority } from "../authority/authority";
import type { SubmitResult } from "../authority/types";
import { LinearClient } from "../client/client";

const schema = new Schema({ nodes: { doc: { content: "paragraph+" }, paragraph: { content: "text*" }, text: {} } });

/**
 * Creates a client on a bare state whose clock moves two seconds per call,
 * so no typing merges.
 *
 * @param doc - Initial document.
 * @param id - Client id.
 * @returns Client, state access and a typing helper.
 */
function member(doc: Node, id: string) {
  let state = EditorState.create({ doc });
  let now = 0;
  const client = new LinearClient({ getState: () => state, dispatch: (tr) => { state = state.apply(tr); }, now: () => (now += 2000) }, id);
  return {
    client,
    state: () => state,
    type(paragraph: number, text: string) {
      let pos = 1;
      for (let index = 0; index < paragraph; index++) pos += state.doc.child(index).nodeSize;
      const tr = state.tr.insertText(text, pos);
      state = state.apply(tr);
      client.capture(tr);
    }
  };
}

describe("catching up after a backlog (proposal 6.4)", () => {
  it("converges when the in-flight change was accepted in the middle of the entries and unsent work follows", () => {
    const base = schema.node("doc", null, Array.from({ length: 40 }, (_, index) => schema.node("paragraph", null, [schema.text(`p${index}`)])));
    const authority = new Authority(schema, base);
    const a = member(base, "a"), b = member(base, "b");
    const publish = (who: typeof b) => {
      const submission = who.client.submission();
      const result: SubmitResult | undefined = submission === null ? undefined : authority.submit(submission);
      who.client.receive(authority.since(who.client.stats.version), result, () => ({ doc: authority.doc, version: authority.version }));
    };
    a.type(0, "A");
    const inFlight = a.client.submission()!;
    for (let index = 0; index < 20; index++) { b.type(index, "b"); publish(b); }
    const result = authority.submit(inFlight);
    for (let index = 20; index < 40; index++) { b.type(index, "b"); publish(b); }
    for (let index = 0; index < 30; index++) a.type(39 - index, "a");
    a.client.receive(authority.since(0), result, () => ({ doc: authority.doc, version: authority.version }));
    expect(a.client.stats).toMatchObject({ version: 41, pending: 30, mismatched: 0, resets: 0 });
    publish(a);
    publish(b);
    expect(a.state().doc.toJSON()).toEqual(authority.doc.toJSON());
    expect(b.state().doc.toJSON()).toEqual(authority.doc.toJSON());
    expect(a.client.stats).toMatchObject({ pending: 0, corrected: 0, mismatched: 0, resets: 0 });
    expect(authority.doc.child(0).textContent).toBe("bAp0");
    expect(authority.doc.child(39).textContent).toBe("bap39");
  });
});
