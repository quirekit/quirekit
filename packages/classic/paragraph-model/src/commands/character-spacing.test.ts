import { describe, expect, it } from "vitest";
import { EditorState, Schema, type Transaction } from "@quirekit/pm";
import { createSetWordCharacterSpacingControlCommand } from "./character-spacing";

const schema = new Schema({
  nodes: { doc: { content: "paragraph+", attrs: { wordParagraphCompatibility: { default: null } } }, paragraph: { content: "text*" }, text: {} }
});

/** @param compatibility - Root compatibility attrs. @param mode - Requested mode. @returns Resulting attrs, or null when refused. */
function run(compatibility: unknown, mode: unknown): unknown {
  let state = EditorState.create({ doc: schema.node("doc", { wordParagraphCompatibility: compatibility }, [schema.node("paragraph")]) });
  const accepted = createSetWordCharacterSpacingControlCommand()({ mode })({
    tr: state.tr, state, dispatch: (tr: Transaction) => { state = state.apply(tr); }
  } as never);
  return accepted ? state.doc.attrs.wordParagraphCompatibility : null;
}

describe("Word character spacing control command", () => {
  it("writes the mode beside existing compatibility decisions", () => {
    expect(run({ wrapTrailSpaces: true, characterSpacingControl: "compressPunctuation" }, "doNotCompress"))
      .toEqual({ wrapTrailSpaces: true, characterSpacingControl: "doNotCompress" });
    expect(run(null, "compressPunctuation")).toEqual({ characterSpacingControl: "compressPunctuation" });
  });

  it("refuses unchanged and unknown modes", () => {
    expect(run({ characterSpacingControl: "compressPunctuation" }, "compressPunctuation")).toBeNull();
    expect(run(null, "doNotCompress")).toBeNull();
    expect(run(null, "compressAll")).toBeNull();
  });
});
