import { QuireEditor } from "@quirekit/core";
import { describe, expect, it } from "vitest";
import { createClassicEditorDocumentExtensions } from "./document";

describe("ClassicEditorCodeBlock", () => {
  it("takes no marks where tracked changes are not installed", () => {
    const editor = new QuireEditor({ extensions: createClassicEditorDocumentExtensions() });
    const codeBlock = editor.schema.nodes.codeBlock!;
    expect(Object.values(editor.schema.marks).filter(type => codeBlock.allowsMarkType(type))).toEqual([]);
    expect(codeBlock.spec.code).toBe(true);
  });
});
