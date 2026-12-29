import { describe, expect, it } from "vitest";
import { EditorState } from "@quirekit/pm";
import { Schema } from "@quirekit/pm";
import { readQuireEditStarts, setQuireEditStarts } from "./edit-starts";

const schema = new Schema({ nodes: { doc: { content: "text*" }, text: {} } });

describe("the separate edits of one transaction", () => {
  it("reads the starts that were declared", () => {
    const tr = setQuireEditStarts(EditorState.create({ schema }).tr, [0, 2, 5]);
    expect(readQuireEditStarts(tr)).toEqual([0, 2, 5]);
  });

  it("keeps the starts another command declared on the transaction", () => {
    const tr = setQuireEditStarts(setQuireEditStarts(EditorState.create({ schema }).tr, [0, 2]), [4, 2]);
    expect(readQuireEditStarts(tr)).toEqual([0, 2, 4]);
  });

  it("reads one edit when none, one, or malformed starts are declared", () => {
    const state = EditorState.create({ schema });
    expect(readQuireEditStarts(state.tr)).toBeUndefined();
    expect(readQuireEditStarts(setQuireEditStarts(state.tr, [0]))).toBeUndefined();
    expect(readQuireEditStarts(state.tr.setMeta("quirekit:edit-starts", [0, 3, 3]))).toBeUndefined();
    expect(readQuireEditStarts(state.tr.setMeta("quirekit:edit-starts", [2, 1]))).toBeUndefined();
  });
});
