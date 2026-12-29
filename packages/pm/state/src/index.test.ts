import type * as PMState from "./index";
import { Schema } from "@quirekit/pm-model";
import { describe, expect, it } from "vitest";

const distEntry = "../dist/index.mjs";
const { EditorState, TextSelection } = (await import(distEntry)) as typeof PMState;

describe("pm-state vendored API", () => {
  it("creates and applies editor transactions", () => {
    const schema = new Schema({
      nodes: {
        doc: { content: "text*" },
        text: {}
      }
    });
    const state = EditorState.create({
      schema,
      doc: schema.node("doc", null, [schema.text("hello")])
    });
    const next = state.apply(state.tr.insertText("!", state.doc.content.size));

    expect(state.doc.textContent).toBe("hello");
    expect(next.doc.textContent).toBe("hello!");
  });

  it("leaves a caret after typing over a selection that ends past an inline node's end", () => {
    const schema = new Schema({
      nodes: {
        doc: { content: "paragraph+" },
        paragraph: { content: "inline*" },
        control: { content: "text*", inline: true, group: "inline" },
        text: { group: "inline" }
      }
    });
    const control = schema.node("control", null, [schema.text("原文")]);
    let state = EditorState.create({
      schema,
      doc: schema.node("doc", null, [schema.node("paragraph", null, [schema.text("前"), control, schema.text("后")])])
    });
    state = state.apply(state.tr.setSelection(TextSelection.create(state.doc, 3, 6)));
    for (const letter of ["新", "的"]) {
      state = state.apply(state.tr.insertText(letter, state.selection.from, state.selection.to));
      expect(state.selection.empty).toBe(true);
    }
    expect(state.doc.textContent).toBe("前新的后");
    expect(state.doc.firstChild!.child(1).textContent).toBe("新的");
  });
});
